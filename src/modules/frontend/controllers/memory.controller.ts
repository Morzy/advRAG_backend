import { Controller, Post, Body, Get, Param, UseGuards } from '@nestjs/common';
import { MemoryService } from '../services/memory.service';
import { AuthGuard } from '../../../guards/auth.guard';
import { ClsService } from 'nestjs-cls';
import { Memory } from '../entities/memory.entity';

@Controller('memories')
export class MemoryController {
  constructor(
    private readonly memoryService: MemoryService,
    private readonly clsService: ClsService,
  ) {}

  /**
   * 用户用户去修改自己的喜好
   * @param content 
   * @returns 
   */
  @UseGuards(AuthGuard)
  @Post('background')
  async addBackgroundMemory(
    @Body('content') content: string,
  ): Promise<Memory> {
    const userId = this.clsService.get('userId');
    return this.memoryService.addBackgroundMemory(userId, content);
  }

  @UseGuards(AuthGuard)
  @Get('background')
  async getBackgroundMemories(): Promise<Memory[]> {
    const userId = this.clsService.get('userId');
    return this.memoryService.getBackgroundMemories(userId);
  }

  @UseGuards(AuthGuard)
  @Post('long-term')
  async addLongTermMemory(
    @Body('content') content: string,
  ): Promise<Memory> {
    const userId = this.clsService.get('userId');
    return this.memoryService.addLongTermMemory(userId, content);
  }

  @UseGuards(AuthGuard)
  @Get('long-term')
  async getLongTermMemory(
    @Param('limit') limit: number = 10,
  ): Promise<Memory[]> {
    const userId = this.clsService.get('userId');
    return this.memoryService.getLongTermMemory(userId, limit);
  }

}