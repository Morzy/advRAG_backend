import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
} from 'typeorm';
import { Conversation } from './conversation.entity';
import { Segment } from './segment.entity';

export enum MessageRole {
  USER = 'user',
  ASSISTANT = 'assistant',
}

@Entity()
export class Message {
  @PrimaryGeneratedColumn()
  id: number;

  @Column('text')
  content: string;

  @Column({ type: 'enum', enum: MessageRole })
  role: MessageRole;

  @Column()
  conversationId: number;

  @ManyToOne(() => Conversation, (conversation) => conversation.messages)
  conversation: Conversation;

  @Column()
  segmentId: number;

  // Many messages belong to one segment
  @ManyToOne(() => Segment, (segment) => segment.messages)
  segment: Segment;

  @Column({ type: 'text', nullable: true })
  contextUsed: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
