import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  CreateDateColumn,
} from 'typeorm';
import { Conversation } from './conversation.entity';
import { Message } from './message.entity';

@Entity()
export class Segment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  conversationId: number;

  @ManyToOne(() => Conversation, (conversation) => conversation.segments)
  conversation: Conversation;

  @Column({ nullable: true })
  parentMessageId: number | null;

  @Column({ type: 'text', nullable: true })
  checkedContext: string | null;

  @OneToMany(() => Message, (message) => message.segment)
  messages: Message[];

  @CreateDateColumn()
  createdAt: Date;
}
