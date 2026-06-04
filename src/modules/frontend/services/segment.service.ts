import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Segment } from '../entities/segment.entity';
import { Conversation } from '../entities/conversation.entity';
import { CreateSegmentDto } from '../dto/create-segment.dto';

@Injectable()
export class SegmentService {
  constructor(
    @InjectRepository(Segment)
    private segmentRepository: Repository<Segment>,
    @InjectRepository(Conversation)
    private conversationsRepository: Repository<Conversation>,
    private dataSource: DataSource,
  ) {}

  async create(
    conversationId: number,
    userId: number,
    dto: CreateSegmentDto,
  ): Promise<Segment> {
    const conversation = await this.conversationsRepository.findOne({
      where: { id: conversationId, user: { id: userId } },
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    return this.dataSource.transaction(async (manager) => {
      const segment = manager.create(Segment, {
        conversationId,
        conversation: { id: conversationId },
        parentMessageId: dto.parentMessageId,
        checkedContext: dto.checkedContext ?? null,
      });
      const savedSegment = await manager.save(segment);

      await manager.update(Conversation, conversationId, {
        activeSegmentId: savedSegment.id,
      });

      return savedSegment;
    });
  }
}
