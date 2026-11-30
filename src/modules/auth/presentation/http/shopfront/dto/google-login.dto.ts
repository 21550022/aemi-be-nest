import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class GoogleLoginDto {
  @ApiProperty({ description: 'Google ID token issued by Google Sign-In' })
  @IsString()
  @IsNotEmpty()
  idToken: string;
}
