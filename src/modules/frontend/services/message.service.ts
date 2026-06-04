import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Message, MessageRole } from '../entities/message.entity';
import { MemoryService } from './memory.service';
import { CreateMessageDto } from '../dto/create-message.dto';

@Injectable()
export class MessageService {
  constructor(
    @InjectRepository(Message)
    private messagesRepository: Repository<Message>,
    private memoryService: MemoryService,
  ) {}

  async create(dto: CreateMessageDto, userId: number): Promise<Message> {
    const message = this.messagesRepository.create({
      content: dto.content,
      role: dto.role,
      conversationId: dto.conversationId,
      conversation: { id: dto.conversationId },
      segmentId: dto.segmentId,
      segment: { id: dto.segmentId },
      contextUsed: dto.contextUsed ?? null,
    });
    const savedMessage = await this.messagesRepository.save(message);

    await this.memoryService.addShortTermMemory(
      dto.conversationId,
      dto.role === MessageRole.USER ? 'human' : 'ai',
      dto.content,
    );

    this.memoryService.checkAndCompressAsync(dto.conversationId, userId);

    return savedMessage;
  }

  async findByConversation(conversationId: number): Promise<Message[]> {
    return this.messagesRepository.find({
      where: { conversationId },
      order: { createdAt: 'ASC' },
    });
  }

  async findOne(id: number): Promise<Message> {
    const message = await this.messagesRepository.findOne({ where: { id } });
    if (!message) {
      throw new NotFoundException('Message not found');
    }
    return message;
  }
}
