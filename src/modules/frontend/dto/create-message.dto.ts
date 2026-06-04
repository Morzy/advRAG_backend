import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MessageRole } from '../entities/message.entity';

export class CreateMessageDto {
  @ApiProperty()
  conversationId: number;

  @ApiProperty()
  segmentId: number;

  @ApiProperty()
  content: string;

  @ApiProperty({ enum: MessageRole })
  role: MessageRole;

  @ApiPropertyOptional({ description: 'Context text used when generating this message' })
  contextUsed?: string;
}
