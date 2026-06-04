import { Controller, Post, Body, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { MessageService } from '../services/message.service';
import { AuthGuard } from '../../../guards/auth.guard';
import { ClsService } from 'nestjs-cls';
import { Message } from '../entities/message.entity';
import { CreateMessageDto } from '../dto/create-message.dto';

@ApiTags('Messages')
@ApiBearerAuth('JWT')
@UseGuards(AuthGuard)
@Controller('messages')
export class MessageController {
  constructor(
    private readonly messageService: MessageService,
    private readonly clsService: ClsService,
  ) {}

  @Post()
  async create(@Body() dto: CreateMessageDto): Promise<Message> {
    const userId = this.clsService.get('userId');
    return this.messageService.create(dto, userId);
  }

  @Get('conversation/:conversationId')
  async findByConversation(
    @Param('conversationId') conversationId: number,
  ): Promise<Message[]> {
    return this.messageService.findByConversation(conversationId);
  }

  @Get(':id')
  async findOne(@Param('id') id: number): Promise<Message> {
    return this.messageService.findOne(id);
  }
}
