import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Memory, MemoryType } from '../entities/memory.entity';
import { Message } from '../entities/message.entity';
import { InMemoryChatMessageHistory } from '@langchain/core/chat_history';
import { HumanMessage, AIMessage, SystemMessage } from '@langchain/core/messages';

const COMPRESSION_WINDOW = 5;

@Injectable()
export class MemoryService {
  private shortTermMemories: Map<number, InMemoryChatMessageHistory> = new Map();

  constructor(
    @InjectRepository(Memory) private memoryRepository: Repository<Memory>,
    @InjectRepository(Message) private messageRepository: Repository<Message>,
  ) {}

  // ── User Preferences ────────────────────────────────────────────────────────

  async addPreference(userId: number, content: string): Promise<Memory> {
    const memory = this.memoryRepository.create({
      type: MemoryType.PREFERENCE,
      content,
      user: { id: userId },
      conversationId: null,
      compressedUpToMessageId: null,
    });
    return this.memoryRepository.save(memory);
  }

  async getPreferences(userId: number): Promise<Memory[]> {
    return this.memoryRepository.find({
      where: { user: { id: userId }, type: MemoryType.PREFERENCE },
      order: { createdAt: 'DESC' },
    });
  }

  // ── Long-Term Memory ────────────────────────────────────────────────────────

  async addLongTermMemory(userId: number, content: string): Promise<Memory> {
    const memory = this.memoryRepository.create({
      type: MemoryType.LONG_TERM,
      content,
      user: { id: userId },
      conversationId: null,
      compressedUpToMessageId: null,
    });
    return this.memoryRepository.save(memory);
  }

  async getLongTermMemory(userId: number, limit = 10): Promise<Memory[]> {
    return this.memoryRepository.find({
      where: { user: { id: userId }, type: MemoryType.LONG_TERM },
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }

  // ── Short-Term (In-Memory) ───────────────────────────────────────────────────

  async addShortTermMemory(conversationId: number, role: string, content: string): Promise<void> {
    let history = this.shortTermMemories.get(conversationId);
    if (!history) {
      history = new InMemoryChatMessageHistory();
      this.shortTermMemories.set(conversationId, history);
    }
    if (role === 'human') {
      await history.addMessage(new HumanMessage(content));
    } else if (role === 'system') {
      await history.addMessage(new SystemMessage(content));
    } else {
      await history.addMessage(new AIMessage(content));
    }
  }

  async getShortTermMemory(conversationId: number): Promise<{ role: string; content: string }[]> {
    const history = this.shortTermMemories.get(conversationId);
    if (!history) {
      return [];
    }
    const messages = await history.getMessages();
    return messages.map((msg) => ({
      role: msg._getType(),
      content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content),
    }));
  }

  async clearShortTermMemory(conversationId: number): Promise<void> {
    this.shortTermMemories.delete(conversationId);
  }

  // ── Conversation Summaries ───────────────────────────────────────────────────

  async getConversationSummaries(conversationId: number): Promise<Memory[]> {
    return this.memoryRepository.find({
      where: { conversationId, type: MemoryType.CONVERSATION_SUMMARY },
      order: { createdAt: 'ASC' },
    });
  }

  // ── Compression ─────────────────────────────────────────────────────────────

  checkAndCompressAsync(conversationId: number, userId: number): void {
    this.runCompression(conversationId, userId).catch((err) =>
      console.error(`[MemoryService] compression error for conversation ${conversationId}:`, err),
    );
  }

  private async runCompression(conversationId: number, userId: number): Promise<void> {
    const lastSummary = await this.memoryRepository.findOne({
      where: { conversationId, type: MemoryType.CONVERSATION_SUMMARY },
      order: { createdAt: 'DESC' },
    });
    const lastCompressedId = lastSummary?.compressedUpToMessageId ?? 0;

    const all = await this.messageRepository.find({
      where: { conversationId },
      order: { createdAt: 'ASC' },
    });
    const pending = all.filter((m) => m.id > lastCompressedId);

    if (pending.length <= COMPRESSION_WINDOW) {
      return;
    }

    const batch = pending.slice(0, COMPRESSION_WINDOW);
    await this.compressWindow(conversationId, userId, batch, batch[batch.length - 1].id);
    await this.rebuildShortTermMemory(conversationId);
  }

  private async compressWindow(
    conversationId: number,
    userId: number,
    messages: Message[],
    upToId: number,
  ): Promise<Memory> {
    // Placeholder: format messages as text. Replace with LLM call when ready.
    const summaryLines = messages.map((m) => `[${m.role}] ${m.content}`);
    const content = `[Compressed summary — messages up to id ${upToId}]\n${summaryLines.join('\n')}`;

    const summary = this.memoryRepository.create({
      type: MemoryType.CONVERSATION_SUMMARY,
      content,
      user: { id: userId },
      conversationId,
      compressedUpToMessageId: upToId,
    });
    return this.memoryRepository.save(summary);
  }

  private async rebuildShortTermMemory(conversationId: number): Promise<void> {
    const summaries = await this.getConversationSummaries(conversationId);
    const lastCompressedId =
      summaries.length > 0 ? (summaries[summaries.length - 1].compressedUpToMessageId ?? 0) : 0;

    const recent = await this.messageRepository.find({
      where: { conversationId },
      order: { createdAt: 'ASC' },
    });
    const uncompressed = recent.filter((m) => m.id > lastCompressedId);

    const history = new InMemoryChatMessageHistory();

    for (const s of summaries) {
      await history.addMessage(new SystemMessage(s.content));
    }
    for (const m of uncompressed) {
      const msg = m.role === 'user' ? new HumanMessage(m.content) : new AIMessage(m.content);
      await history.addMessage(msg);
    }

    this.shortTermMemories.set(conversationId, history);
  }

  // ── Combined Context ─────────────────────────────────────────────────────────

  async getCombinedMemory(
    userId: number,
    conversationId: number,
  ): Promise<{
    preferences: Memory[];
    longTerm: Memory[];
    conversationSummaries: Memory[];
    shortTerm: { role: string; content: string }[];
  }> {
    const [preferences, longTerm, conversationSummaries, shortTerm] = await Promise.all([
      this.getPreferences(userId),
      this.getLongTermMemory(userId),
      this.getConversationSummaries(conversationId),
      this.getShortTermMemory(conversationId),
    ]);

    return { preferences, longTerm, conversationSummaries, shortTerm };
  }
}
