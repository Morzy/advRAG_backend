import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Memory } from '../entities/memory.entity';
import { ChatMessageHistory } from 'langchain/memory';
import { InMemoryChatMessageHistory } from 'langchain/stores/message/in_memory';

@Injectable()
export class MemoryService {
  private shortTermMemories: Map<number, ChatMessageHistory> = new Map();

  constructor(
    @InjectRepository(Memory) private memoryRepository: Repository<Memory>,
  ) {}

  async addBackgroundMemory(userId: number, content: string): Promise<Memory> {
    const memory = this.memoryRepository.create({
      content,
      isBackground: true,
      user: { id: userId },
    });
    return this.memoryRepository.save(memory);
  }

  async getBackgroundMemories(userId: number): Promise<Memory[]> {
    return this.memoryRepository.find({
      where: { user: { id: userId }, isBackground: true },
      order: { createdAt: 'DESC' },
    });
  }

  async addShortTermMemory(conversationId: number, role: string, content: string): Promise<void> {
    let history = this.shortTermMemories.get(conversationId);
    if (!history) {
      history = new ChatMessageHistory(new InMemoryChatMessageHistory());
      this.shortTermMemories.set(conversationId, history);
    }
    await history.addMessage({ role, content });
  }

  async getShortTermMemory(conversationId: number): Promise<{ role: string; content: string }[]> {
    const history = this.shortTermMemories.get(conversationId);
    if (!history) {
      return [];
    }
    const messages = await history.getMessages();
    return messages.map(msg => ({
      role: msg._getType(),
      content: msg.content.toString(),
    }));
  }

  async clearShortTermMemory(conversationId: number): Promise<void> {
    this.shortTermMemories.delete(conversationId);
  }

  async getLongTermMemory(userId: number, limit: number = 10): Promise<Memory[]> {
    return this.memoryRepository.find({
      where: { user: { id: userId }, isBackground: false },
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }

  async addLongTermMemory(userId: number, content: string): Promise<Memory> {
    const memory = this.memoryRepository.create({
      content,
      isBackground: false,
      user: { id: userId },
    });
    return this.memoryRepository.save(memory);
  }

  async getCombinedMemory(userId: number, conversationId: number): Promise<{
    background: Memory[];
    longTerm: Memory[];
    shortTerm: { role: string; content: string }[];
  }> {
    const [background, longTerm, shortTerm] = await Promise.all([
      this.getBackgroundMemories(userId),
      this.getLongTermMemory(userId),
      this.getShortTermMemory(conversationId),
    ]);

    return {
      background,
      longTerm,
      shortTerm,
    };
  }
}