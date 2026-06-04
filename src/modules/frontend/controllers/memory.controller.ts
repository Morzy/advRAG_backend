import { Controller, Post, Body, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { MemoryService } from '../services/memory.service';
import { AuthGuard } from '../../../guards/auth.guard';
import { ClsService } from 'nestjs-cls';
import { Memory } from '../entities/memory.entity';

@ApiTags('Memory')
@ApiBearerAuth('JWT')
@UseGuards(AuthGuard)
@Controller('memories')
export class MemoryController {
  constructor(
    private readonly memoryService: MemoryService,
    private readonly clsService: ClsService,
  ) {}

  @Post('preference')
  async addPreference(@Body('content') content: string): Promise<Memory> {
    const userId = this.clsService.get('userId');
    return this.memoryService.addPreference(userId, content);
  }

  @Get('preference')
  async getPreferences(): Promise<Memory[]> {
    const userId = this.clsService.get('userId');
    return this.memoryService.getPreferences(userId);
  }

  @Post('long-term')
  async addLongTermMemory(@Body('content') content: string): Promise<Memory> {
    const userId = this.clsService.get('userId');
    return this.memoryService.addLongTermMemory(userId, content);
  }

  @Get('long-term')
  async getLongTermMemory(): Promise<Memory[]> {
    const userId = this.clsService.get('userId');
    return this.memoryService.getLongTermMemory(userId);
  }

  @Get('conversation/:conversationId')
  async getConversationSummaries(
    @Param('conversationId') conversationId: number,
  ): Promise<Memory[]> {
    return this.memoryService.getConversationSummaries(conversationId);
  }
}
