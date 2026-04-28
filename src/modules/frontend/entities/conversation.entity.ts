import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany } from 'typeorm';
import { User } from './user.entity';
import { Message } from './message.entity';

@Entity()
export class Conversation {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  title: string;

  @ManyToOne(() => User, user => user.conversations)
  user: User;

  @Column({ nullable: true })
  parentId: number;

  @ManyToOne(() => Conversation, conversation => conversation.childConversations, { nullable: true })
  parent: Conversation;

  @OneToMany(() => Conversation, conversation => conversation.parent)
  childConversations: Conversation[];

  @OneToMany(() => Message, message => message.conversation)
  messages: Message[];
}