import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
} from 'typeorm';
import { Document } from './document.entity';

@Entity('document_chunk')
export class DocumentChunk {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  documentId: number;

  @ManyToOne(() => Document, { onDelete: 'CASCADE' })
  document: Document;

  @Column('text')
  content: string;

  @Column({ type: 'varchar', length: 512, nullable: true })
  sectionPath: string | null;

  @Column()
  chunkIndex: number;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, unknown> | null;

  @CreateDateColumn()
  createdAt: Date;
}
