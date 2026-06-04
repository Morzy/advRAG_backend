import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateSegmentDto {
  @ApiProperty({ description: 'ID of the AI message that triggered this branch' })
  parentMessageId: number;

  @ApiPropertyOptional({ description: 'Selected text from the parent message that triggered this branch' })
  checkedContext?: string;
}
