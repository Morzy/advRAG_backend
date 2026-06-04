import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
} from 'typeorm';
import { User } from './user.entity';

export enum MemoryType {
  PREFERENCE = 'preference',
  LONG_TERM = 'long_term',
  CONVERSATION_SUMMARY = 'conversation_summary',
}

@Entity()
export class Memory {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'enum', enum: MemoryType })
  type: MemoryType;

  @Column('text')
  content: string;

  @ManyToOne(() => User, user => user.memories)
  user: User;

  @Column({ nullable: true })
  conversationId: number | null;

  @Column({ nullable: true })
  compressedUpToMessageId: number | null;

  @CreateDateColumn()
  createdAt: Date;
}
