import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Document, DocumentStatus } from '../entities/document.entity';
import { DocumentChunk } from '../entities/document-chunk.entity';
import { DocumentProcessorService } from './document-processor.service';
import * as fs from 'fs';

@Injectable()
export class DocumentService {
  constructor(
    @InjectRepository(Document)
    private documentRepository: Repository<Document>,
    @InjectRepository(DocumentChunk)
    private chunkRepository: Repository<DocumentChunk>,
    private processorService: DocumentProcessorService,
  ) {}

  async upload(
    userId: number,
    file: { originalname: string; size: number; mimetype: string; path: string },
  ): Promise<Document> {
    const doc = this.documentRepository.create({
      name: file.originalname,
      size: file.size,
      mimeType: file.mimetype,
      status: DocumentStatus.PROCESSING,
      userId,
      filePath: file.path,
      excerpt: null,
      markdownContent: null,
      errorMessage: null,
    });
    const saved = await this.documentRepository.save(doc);

    this.processAsync(saved.id, saved.filePath!, file.mimetype);

    return saved;
  }

  async findAll(userId: number): Promise<Document[]> {
    return this.documentRepository.find({
      where: { userId },
      order: { uploadedAt: 'DESC' },
    });
  }

  async findOne(id: number, userId: number): Promise<Document> {
    const doc = await this.documentRepository.findOne({ where: { id, userId } });
    if (!doc) {
      throw new NotFoundException('Document not found');
    }
    return doc;
  }

  async remove(id: number, userId: number): Promise<void> {
    const doc = await this.findOne(id, userId);
    if (doc.filePath && fs.existsSync(doc.filePath)) {
      fs.unlinkSync(doc.filePath);
    }
    await this.documentRepository.remove(doc);
  }

  private processAsync(id: number, filePath: string, mimeType: string): void {
    this.runProcessing(id, filePath, mimeType).catch((err) =>
      console.error(`[DocumentService] processing error for document ${id}:`, err),
    );
  }

  private async runProcessing(id: number, filePath: string, mimeType: string): Promise<void> {
    try {
      const markdown = await this.processorService.convertToMarkdown(filePath, mimeType);
      const chunks = this.processorService.chunkMarkdown(markdown);

      await this.documentRepository.update(id, {
        status: DocumentStatus.READY,
        markdownContent: markdown,
        excerpt: markdown.substring(0, 200),
      });

      await this.chunkRepository.save(
        chunks.map((c) =>
          this.chunkRepository.create({
            documentId: id,
            document: { id },
            content: c.content,
            sectionPath: c.sectionPath,
            chunkIndex: c.chunkIndex,
            metadata: Object.keys(c.metadata).length > 0 ? c.metadata : null,
          }),
        ),
      );
    } catch (err) {
      await this.documentRepository.update(id, {
        status: DocumentStatus.ERROR,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
