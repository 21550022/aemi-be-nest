import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { Category } from '../../../../domain/models/category.model.js';

export class CategoryResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  parentId: string | null;

  @ApiProperty({ example: 'Chăm sóc da' })
  name: string;

  @ApiProperty({ example: 'cham-soc-da' })
  slug: string;

  @ApiProperty({ example: 1 })
  sortOrder: number;

  @ApiProperty({ type: () => [CategoryResponseDto] })
  children: CategoryResponseDto[];

  static fromDomain(category: Category): CategoryResponseDto {
    const dto = new CategoryResponseDto();
    dto.id = category.id;
    dto.parentId = category.parentId;
    dto.name = category.name;
    dto.slug = category.slug;
    dto.sortOrder = category.sortOrder;
    dto.children = category.children.map(child => CategoryResponseDto.fromDomain(child));
    return dto;
  }
}
