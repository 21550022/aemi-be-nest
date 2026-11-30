import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({ description: 'Refresh token to exchange for a new token pair' })
  @IsString()
  @IsNotEmpty()
  refreshToken: string;
}
