import { Controller, Post, Body, Get, Param, UseGuards } from '@nestjs/common';
import { MessageService } from '../services/message.service';
import { AuthGuard } from '../../../guards/auth.guard';
import { Message, MessageRole } from '../entities/message.entity';

@Controller('messages')
export class MessageController {
  constructor(private readonly messageService: MessageService) {}

  @UseGuards(AuthGuard)
  @Post()
  async create(
    @Body('conversationId') conversationId: number,
    @Body('content') content: string,
    @Body('role') role: MessageRole,
    @Body('segmentIndex') segmentIndex?: number,
  ): Promise<Message> {
    return this.messageService.create(conversationId, content, role, segmentIndex);
  }

  @UseGuards(AuthGuard)
  @Get('conversation/:conversationId')
  async findByConversation(@Param('conversationId') conversationId: number): Promise<Message[]> {
    return this.messageService.findByConversation(conversationId);
  }

  @UseGuards(AuthGuard)
  @Get(':id')
  async findOne(@Param('id') id: number): Promise<Message> {
    return this.messageService.findOne(id);
  }
}