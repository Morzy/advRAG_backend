import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Conversation } from '../entities/conversation.entity';

@Injectable()
export class ConversationService {
  constructor(
    @InjectRepository(Conversation)
    private conversationsRepository: Repository<Conversation>,
  ) {}

  async create(userId: number, title: string): Promise<Conversation> {
    const conversation = this.conversationsRepository.create({
      title,
      user: { id: userId },
    });
    return this.conversationsRepository.save(conversation);
  }

  async findByUser(userId: number): Promise<Conversation[]> {
    return this.conversationsRepository.find({
      where: { user: { id: userId } },
      relations: ['messages'],
    });
  }

  async findOne(id: number): Promise<Conversation> {
    const conversation = await this.conversationsRepository.findOne({
      where: { id },
      relations: ['messages'],
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }
    return conversation;
  }

  async createChildConversation(parentId: number, title: string): Promise<Conversation> {
    const parentConversation = await this.findOne(parentId);
    const childConversation = this.conversationsRepository.create({
      title,
      user: parentConversation.user,
      parent: parentConversation,
      parentId: parentId,
    });
    return this.conversationsRepository.save(childConversation);
  }
}