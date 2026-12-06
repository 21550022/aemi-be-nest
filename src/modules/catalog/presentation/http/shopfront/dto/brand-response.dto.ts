import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { Brand } from '../../../../domain/models/brand.model.js';

export class BrandResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'La Roche-Posay' })
  name: string;

  @ApiProperty({ example: 'la-roche-posay' })
  slug: string;

  @ApiPropertyOptional({ nullable: true })
  logoUrl: string | null;

  static fromDomain(brand: Brand): BrandResponseDto {
    const dto = new BrandResponseDto();
    dto.id = brand.id;
    dto.name = brand.name;
    dto.slug = brand.slug;
    dto.logoUrl = brand.logoUrl;
    return dto;
  }
}
