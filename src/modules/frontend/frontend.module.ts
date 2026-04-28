import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { Conversation } from './entities/conversation.entity';
import { Message } from './entities/message.entity';
import { Memory } from './entities/memory.entity';
import { UserService } from './services/user.service';
import { ConversationService } from './services/conversation.service';
import { MessageService } from './services/message.service';
import { MemoryService } from './services/memory.service';
import { UserController } from './controllers/user.controller';
import { ConversationController } from './controllers/conversation.controller';
import { MessageController } from './controllers/message.controller';
import { MemoryController } from './controllers/memory.controller';
import JwtUtil from '../../utils/jwt.util';

@Module({
  imports: [TypeOrmModule.forFeature([User, Conversation, Message, Memory])],
  controllers: [UserController, ConversationController, MessageController, MemoryController],
  providers: [UserService, ConversationService, MessageService, MemoryService, JwtUtil],
  exports: [UserService, JwtUtil, MemoryService],
})
export class FrontendModule {}