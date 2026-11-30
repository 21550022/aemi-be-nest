import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserStatus } from '../../../../../users/domain/enums/user-status.enum.js';

export class AuthUserSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'demo.shopfront@aemi.vn' })
  email: string;

  @ApiProperty({ example: 'Demo Shopfront' })
  displayName: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  avatarUrl: string | null;
}

export class AuthResponseDto {
  @ApiProperty()
  accessToken: string;

  @ApiProperty()
  refreshToken: string;

  @ApiProperty({ example: 900 })
  expiresIn: number;

  @ApiProperty({ type: AuthUserSummaryDto })
  user: AuthUserSummaryDto;
}

export class CurrentUserDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'demo.shopfront@aemi.vn' })
  email: string;

  @ApiProperty()
  emailVerified: boolean;

  @ApiProperty({ example: 'Demo Shopfront' })
  displayName: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  avatarUrl: string | null;

  @ApiProperty({ enum: UserStatus })
  status: UserStatus;

  @ApiProperty()
  hasPassword: boolean;
}
