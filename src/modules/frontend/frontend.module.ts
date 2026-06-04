import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { Conversation } from './entities/conversation.entity';
import { Segment } from './entities/segment.entity';
import { Message } from './entities/message.entity';
import { Memory } from './entities/memory.entity';
import { Document } from './entities/document.entity';
import { DocumentChunk } from './entities/document-chunk.entity';
import { UserService } from './services/user.service';
import { ConversationService } from './services/conversation.service';
import { SegmentService } from './services/segment.service';
import { MessageService } from './services/message.service';
import { MemoryService } from './services/memory.service';
import { DocumentService } from './services/document.service';
import { DocumentProcessorService } from './services/document-processor.service';
import { UserController } from './controllers/user.controller';
import { ConversationController } from './controllers/conversation.controller';
import { SegmentController } from './controllers/segment.controller';
import { MessageController } from './controllers/message.controller';
import { MemoryController } from './controllers/memory.controller';
import { DocumentController } from './controllers/document.controller';
import JwtUtil from '../../utils/jwt.util';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Conversation, Segment, Message, Memory, Document, DocumentChunk]),
  ],
  controllers: [
    UserController,
    ConversationController,
    SegmentController,
    MessageController,
    MemoryController,
    DocumentController,
  ],
  providers: [
    UserService,
    ConversationService,
    SegmentService,
    MessageService,
    MemoryService,
    DocumentService,
    DocumentProcessorService,
    JwtUtil,
  ],
  exports: [UserService, JwtUtil, MemoryService],
})
export class FrontendModule {}
