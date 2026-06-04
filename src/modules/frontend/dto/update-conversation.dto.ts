import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateConversationDto {
  @ApiPropertyOptional()
  title?: string;

  @ApiPropertyOptional({ description: 'Set the currently active segment' })
  activeSegmentId?: number;
}
