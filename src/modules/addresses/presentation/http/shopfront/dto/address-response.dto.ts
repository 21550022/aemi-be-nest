import { ApiProperty } from '@nestjs/swagger';
import type { AddressRecord } from '../../../../application/interfaces/outbound/addresses-repository.interface.js';

export class AddressResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Chị Lan (Spa Aemi)' })
  recipientName: string;

  @ApiProperty({ example: '0901234567' })
  phone: string;

  @ApiProperty({ example: '123 Nguyễn Huệ, Q1, TP.HCM' })
  fullAddress: string;

  @ApiProperty({ example: true })
  isDefault: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  static fromRecord(record: AddressRecord): AddressResponseDto {
    const dto = new AddressResponseDto();
    dto.id = record.id;
    dto.recipientName = record.recipientName;
    dto.phone = record.phone;
    dto.fullAddress = record.fullAddress;
    dto.isDefault = record.isDefault;
    dto.createdAt = record.createdAt;
    dto.updatedAt = record.updatedAt;
    return dto;
  }
}
