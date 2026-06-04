import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import { parse as parseYaml } from 'yaml';
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import TurndownService from 'turndown';

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export interface ChunkData {
  content: string;
  sectionPath: string | null;
  chunkIndex: number;
  metadata: Record<string, unknown>;
}

@Injectable()
export class DocumentProcessorService {
  // ── File → Markdown ─────────────────────────────────────────────────────────

  async convertToMarkdown(filePath: string, mimeType: string): Promise<string> {
    const buffer = fs.readFileSync(filePath);

    if (mimeType === 'application/pdf') {
      return this.convertPdf(buffer);
    }
    if (mimeType === DOCX_MIME) {
      return this.convertDocx(buffer);
    }
    if (mimeType.startsWith('text/')) {
      return buffer.toString('utf-8');
    }
    throw new Error(`Unsupported file type: ${mimeType}`);
  }

  private async convertPdf(buffer: Buffer): Promise<string> {
    const data = await pdfParse(buffer);
    return data.text
      .split('\n\n')
      .map((p: string) => p.trim())
      .filter((p: string) => p.length > 0)
      .join('\n\n');
  }

  private async convertDocx(buffer: Buffer): Promise<string> {
    const result = await mammoth.convertToHtml({ buffer });
    const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced' });
    td.remove('img');
    return td.turndown(result.value);
  }

  // ── Markdown → Chunks ────────────────────────────────────────────────────────

  chunkMarkdown(markdown: string): ChunkData[] {
    const { meta, body } = this.extractFrontMatter(markdown);
    return this.splitByHeadings(body, meta);
  }

  private extractFrontMatter(markdown: string): {
    meta: Record<string, unknown>;
    body: string;
  } {
    const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    if (!match) return { meta: {}, body: markdown };
    try {
      const parsed = parseYaml(match[1]);
      const meta = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
      return { meta, body: match[2] };
    } catch {
      return { meta: {}, body: markdown };
    }
  }

  private splitByHeadings(
    body: string,
    meta: Record<string, unknown>,
  ): ChunkData[] {
    const lines = body.split('\n');
    const chunks: ChunkData[] = [];
    const pathStack: string[] = [];
    let buffer: string[] = [];
    let chunkIndex = 0;

    const flush = () => {
      const content = buffer.join('\n').trim();
      if (content) {
        chunks.push({
          content,
          sectionPath: pathStack.filter(Boolean).join(' > ') || null,
          chunkIndex: chunkIndex++,
          metadata: meta,
        });
      }
      buffer = [];
    };

    for (const line of lines) {
      const headingMatch = line.match(/^(#{1,3}) (.+)/);
      if (headingMatch) {
        flush();
        const level = headingMatch[1].length - 1; // 0-indexed
        pathStack[level] = headingMatch[2].trim();
        pathStack.splice(level + 1); // drop deeper levels
      } else {
        buffer.push(line);
      }
    }
    flush();

    // If no headings were found, the whole document is one chunk
    if (chunks.length === 0) {
      const content = body.trim();
      if (content) {
        chunks.push({ content, sectionPath: null, chunkIndex: 0, metadata: meta });
      }
    }

    return chunks;
  }
}
