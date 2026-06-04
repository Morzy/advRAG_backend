import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateConversationDto {
  @ApiPropertyOptional({ description: 'Title of the conversation (defaults to first 28 chars of firstMessage)' })
  title?: string;

  @ApiProperty({ description: 'Content of the first user message' })
  firstMessage: string;
}
