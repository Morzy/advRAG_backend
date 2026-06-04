import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Conversation } from '../entities/conversation.entity';
import { Segment } from '../entities/segment.entity';
import { Message, MessageRole } from '../entities/message.entity';
import { MemoryService } from './memory.service';
import { CreateConversationDto } from '../dto/create-conversation.dto';
import { UpdateConversationDto } from '../dto/update-conversation.dto';

interface MessageNode {
  id: number;
  conversationId: number;
  role: MessageRole;
  content: string;
  timestamp: number;
  contextUsed: string | null;
  childSegments: SegmentNode[];
}

interface SegmentNode {
  id: number;
  parentMessageId: number | null;
  checkedContext: string | null;
  messages: MessageNode[];
}

export interface ConversationListItem {
  id: number;
  title: string;
  activeSegmentId: number | null;
  messageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginatedConversations {
  items: ConversationListItem[];
  total: number;
  page: number;
  pageSize: number;
}

@Injectable()
export class ConversationService {
  constructor(
    @InjectRepository(Conversation)
    private conversationsRepository: Repository<Conversation>,
    @InjectRepository(Segment)
    private segmentRepository: Repository<Segment>,
    @InjectRepository(Message)
    private messageRepository: Repository<Message>,
    private dataSource: DataSource,
    private memoryService: MemoryService,
  ) {}

  async create(userId: number, dto: CreateConversationDto): Promise<object> {
    if (!dto.firstMessage?.trim()) {
      throw new BadRequestException('firstMessage is required');
    }

    const title = dto.title?.trim() || dto.firstMessage.substring(0, 28);

    const result = await this.dataSource.transaction(async (manager) => {
      const conversation = manager.create(Conversation, {
        title,
        user: { id: userId },
        rootSegmentId: null,
        activeSegmentId: null,
      });
      const savedConversation = await manager.save(conversation);

      const segment = manager.create(Segment, {
        conversationId: savedConversation.id,
        conversation: { id: savedConversation.id },
        parentMessageId: null,
        checkedContext: null,
      });
      const savedSegment = await manager.save(segment);

      const rootMessage = manager.create(Message, {
        content: dto.firstMessage,
        role: MessageRole.USER,
        conversationId: savedConversation.id,
        conversation: { id: savedConversation.id },
        segmentId: savedSegment.id,
        segment: { id: savedSegment.id },
        contextUsed: null,
      });
      await manager.save(rootMessage);

      savedConversation.rootSegmentId = savedSegment.id;
      savedConversation.activeSegmentId = savedSegment.id;
      await manager.save(savedConversation);

      return savedConversation;
    });

    await this.memoryService.addShortTermMemory(
      result.id,
      'human',
      dto.firstMessage,
    );

    return this.buildTree(result.id);
  }

  async findByUser(
    userId: number,
    page = 1,
    pageSize = 20,
  ): Promise<PaginatedConversations> {
    const [items, total] = await this.conversationsRepository.findAndCount({
      where: { user: { id: userId } },
      order: { updatedAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    const itemsWithCount = await Promise.all(
      items.map(async (conv) => {
        const messageCount = await this.messageRepository.count({
          where: { conversationId: conv.id },
        });
        return {
          id: conv.id,
          title: conv.title,
          activeSegmentId: conv.activeSegmentId,
          messageCount,
          createdAt: conv.createdAt,
          updatedAt: conv.updatedAt,
        };
      }),
    );

    return { items: itemsWithCount, total, page, pageSize };
  }

  async findOne(id: number): Promise<object> {
    const conversation = await this.conversationsRepository.findOne({
      where: { id },
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }
    return this.buildTree(id);
  }

  async update(
    id: number,
    userId: number,
    dto: UpdateConversationDto,
  ): Promise<Conversation> {
    const conversation = await this.conversationsRepository.findOne({
      where: { id, user: { id: userId } },
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }
    if (dto.title !== undefined) conversation.title = dto.title;
    if (dto.activeSegmentId !== undefined)
      conversation.activeSegmentId = dto.activeSegmentId;
    return this.conversationsRepository.save(conversation);
  }

  async remove(id: number, userId: number): Promise<void> {
    const conversation = await this.conversationsRepository.findOne({
      where: { id, user: { id: userId } },
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }
    await this.conversationsRepository.remove(conversation);
  }

  private async buildTree(conversationId: number): Promise<object> {
    const conversation = await this.conversationsRepository.findOne({
      where: { id: conversationId },
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const segments = await this.segmentRepository.find({
      where: { conversationId },
      order: { createdAt: 'ASC' },
    });

    const messages = await this.messageRepository.find({
      where: { conversationId },
      order: { createdAt: 'ASC' },
    });

    const messagesBySegment = new Map<number, Message[]>();
    for (const msg of messages) {
      if (!messagesBySegment.has(msg.segmentId)) {
        messagesBySegment.set(msg.segmentId, []);
      }
      messagesBySegment.get(msg.segmentId)!.push(msg);
    }

    const segmentsByParentMsg = new Map<number, Segment[]>();
    for (const seg of segments) {
      if (seg.parentMessageId != null) {
        if (!segmentsByParentMsg.has(seg.parentMessageId)) {
          segmentsByParentMsg.set(seg.parentMessageId, []);
        }
        segmentsByParentMsg.get(seg.parentMessageId)!.push(seg);
      }
    }

    const rootSegment = segments.find((s) => s.parentMessageId == null);
    if (!rootSegment) {
      throw new NotFoundException('Root segment not found');
    }

    const buildSegmentNode = (seg: Segment): SegmentNode => {
      const msgs = messagesBySegment.get(seg.id) ?? [];
      return {
        id: seg.id,
        parentMessageId: seg.parentMessageId,
        checkedContext: seg.checkedContext,
        messages: msgs.map((msg) => ({
          id: msg.id,
          conversationId: msg.conversationId,
          role: msg.role,
          content: msg.content,
          timestamp: msg.createdAt.getTime(),
          contextUsed: msg.contextUsed,
          childSegments: (segmentsByParentMsg.get(msg.id) ?? []).map(
            buildSegmentNode,
          ),
        })),
      };
    };

    return {
      id: conversation.id,
      title: conversation.title,
      rootSegmentId: conversation.rootSegmentId,
      activeSegmentId: conversation.activeSegmentId,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
      rootSegment: buildSegmentNode(rootSegment),
    };
  }
}
