import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateUserDto {
  @ApiPropertyOptional()
  displayName?: string;

  @ApiPropertyOptional()
  username?: string;
}
