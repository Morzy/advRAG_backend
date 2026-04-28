import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Message, MessageRole } from '../entities/message.entity';
import { MemoryService } from './memory.service';

@Injectable()
export class MessageService {
  constructor(
    @InjectRepository(Message)
    private messagesRepository: Repository<Message>,
    private memoryService: MemoryService,
  ) {}

  async create(
    conversationId: number,
    content: string,
    role: MessageRole,
    segmentIndex?: number,
  ): Promise<Message> {
    const message = this.messagesRepository.create({
      content,
      role,
      segmentIndex,
      conversation: { id: conversationId },
    });
    const savedMessage = await this.messagesRepository.save(message);
    
    // 添加到短期记忆
    await this.memoryService.addShortTermMemory(
      conversationId,
      role === MessageRole.USER ? 'human' : 'ai',
      content,
    );
    
    return savedMessage;
  }

  async findByConversation(conversationId: number): Promise<Message[]> {
    return this.messagesRepository.find({
      where: { conversation: { id: conversationId } },
      order: { id: 'ASC' },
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