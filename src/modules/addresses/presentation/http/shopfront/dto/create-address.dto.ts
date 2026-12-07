import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export const PHONE_REGEX = /^[0-9+\-\s]{8,20}$/;

export class CreateAddressDto {
  @ApiProperty({ example: 'Chị Lan (Spa Aemi)', maxLength: 150 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  recipientName: string;

  @ApiProperty({ example: '0901234567', maxLength: 20 })
  @IsString()
  @Matches(PHONE_REGEX, { message: 'phone must be 8-20 characters of digits, +, -, or spaces' })
  phone: string;

  @ApiProperty({ example: '123 Nguyễn Huệ, Q1, TP.HCM', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  fullAddress: string;

  @ApiPropertyOptional({ example: true, default: false })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
