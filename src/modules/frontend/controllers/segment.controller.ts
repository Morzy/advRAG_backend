import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { SegmentService } from '../services/segment.service';
import { AuthGuard } from '../../../guards/auth.guard';
import { ClsService } from 'nestjs-cls';
import { CreateSegmentDto } from '../dto/create-segment.dto';

@ApiTags('Segments')
@ApiBearerAuth('JWT')
@UseGuards(AuthGuard)
@Controller('conversations')
export class SegmentController {
  constructor(
    private readonly segmentService: SegmentService,
    private readonly clsService: ClsService,
  ) {}

  @Post(':id/segments')
  create(
    @Param('id', ParseIntPipe) conversationId: number,
    @Body() dto: CreateSegmentDto,
  ) {
    const userId = this.clsService.get<number>('userId');
    return this.segmentService.create(conversationId, userId, dto);
  }
}
