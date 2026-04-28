import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from 'typeorm';
import { Conversation } from './conversation.entity';

export enum MessageRole {
  USER = 'user',
  AI = 'ai',
}

@Entity()
export class Message {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  content: string;

  @Column({ type: 'enum', enum: MessageRole })
  role: MessageRole;

  @Column({ nullable: true })
  segmentIndex: number;

  @ManyToOne(() => Conversation, conversation => conversation.messages)
  conversation: Conversation;
}