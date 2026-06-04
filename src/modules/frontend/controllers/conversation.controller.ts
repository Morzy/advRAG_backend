import {
  Controller,
  Post,
  Body,
  Get,
  Param,
  Patch,
  Delete,
  Query,
  UseGuards,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { ConversationService } from '../services/conversation.service';
import { AuthGuard } from '../../../guards/auth.guard';
import { ClsService } from 'nestjs-cls';
import { CreateConversationDto } from '../dto/create-conversation.dto';
import { UpdateConversationDto } from '../dto/update-conversation.dto';

@ApiTags('Conversations')
@ApiBearerAuth('JWT')
@UseGuards(AuthGuard)
@Controller('conversations')
export class ConversationController {
  constructor(
    private readonly conversationService: ConversationService,
    private readonly clsService: ClsService,
  ) {}

  @Post()
  create(@Body() dto: CreateConversationDto) {
    const userId = this.clsService.get<number>('userId');
    return this.conversationService.create(userId, dto);
  }

  @Get('user')
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  findByUser(
    @Query('page') page?: number,
    @Query('pageSize') pageSize?: number,
  ) {
    const userId = this.clsService.get<number>('userId');
    return this.conversationService.findByUser(
      userId,
      page ? Number(page) : 1,
      pageSize ? Number(pageSize) : 20,
    );
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.conversationService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateConversationDto,
  ) {
    const userId = this.clsService.get<number>('userId');
    return this.conversationService.update(id, userId, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number) {
    const userId = this.clsService.get<number>('userId');
    return this.conversationService.remove(id, userId);
  }
}
