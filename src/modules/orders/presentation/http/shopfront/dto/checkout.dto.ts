import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaymentMethod } from '../../../../domain/enums/payment-method.enum.js';

export class CheckoutDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Fallback to default address if omitted' })
  @IsOptional()
  @IsUUID()
  addressId?: string;

  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.BANK_TRANSFER })
  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @ApiPropertyOptional({ example: 'Giao giờ hành chính', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @ApiPropertyOptional({ example: 'checkout-20261207-001', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  idempotencyKey?: string;
}
