import { Controller, Post, Body, Get, Param, UseGuards } from '@nestjs/common';
import { ConversationService } from '../services/conversation.service';
import { AuthGuard } from '../../../guards/auth.guard';
import { ClsService } from 'nestjs-cls';
import { Conversation } from '../entities/conversation.entity';

@Controller('conversations')
export class ConversationController {
  constructor(
    private readonly conversationService: ConversationService,
    private readonly clsService: ClsService,
  ) {}

  @UseGuards(AuthGuard)
  @Post()
  async create(
    @Body('title') title: string,
  ): Promise<Conversation> {
    const userId = this.clsService.get('userId');
    return this.conversationService.create(userId, title);
  }

  @UseGuards(AuthGuard)
  @Get('user')
  async findByUser(): Promise<Conversation[]> {
    const userId = this.clsService.get('userId');
    return this.conversationService.findByUser(userId);
  }

  @UseGuards(AuthGuard)
  @Get(':id')
  async findOne(@Param('id') id: number): Promise<Conversation> {
    return this.conversationService.findOne(id);
  }

  @UseGuards(AuthGuard)
  @Post('child')
  async createChildConversation(
    @Body('parentId') parentId: number,
    @Body('title') title: string,
  ): Promise<Conversation> {
    return this.conversationService.createChildConversation(parentId, title);
  }
}