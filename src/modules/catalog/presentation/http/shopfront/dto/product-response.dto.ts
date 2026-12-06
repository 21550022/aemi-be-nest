import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { PaginatedProductsResult } from '../../../../application/interfaces/inbound/catalog-query.interface.js';
import type { ProductSku } from '../../../../domain/models/product-sku.model.js';
import type { Product } from '../../../../domain/models/product.model.js';

export class ProductSkuResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'LRP-B5-30ML' })
  skuCode: string;

  @ApiProperty({ example: 'Chai 30ml' })
  name: string;

  @ApiProperty({ example: 520000 })
  price: number;

  @ApiPropertyOptional({ example: 680000, nullable: true })
  compareAtPrice: number | null;

  @ApiProperty({ example: 100 })
  stockQty: number;

  @ApiProperty({ example: 5 })
  minOrderQty: number;

  @ApiProperty({ example: false })
  isOutOfStock: boolean;

  static fromDomain(sku: ProductSku): ProductSkuResponseDto {
    const dto = new ProductSkuResponseDto();
    dto.id = sku.id;
    dto.skuCode = sku.skuCode;
    dto.name = sku.name;
    dto.price = sku.price.toNumber();
    dto.compareAtPrice = sku.compareAtPrice?.toNumber() ?? null;
    dto.stockQty = sku.stockQty;
    dto.minOrderQty = sku.minOrderQty;
    dto.isOutOfStock = sku.isOutOfStock();
    return dto;
  }
}

export class ProductCategorySummaryDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Serum & Đặc trị' })
  name: string;

  @ApiProperty({ example: 'serum-dac-tri' })
  slug: string;
}

export class ProductBrandSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'La Roche-Posay' })
  name: string;

  @ApiProperty({ example: 'la-roche-posay' })
  slug: string;
}

export class ProductResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Serum Hyalu B5' })
  name: string;

  @ApiProperty({ example: 'serum-hyalu-b5' })
  slug: string;

  @ApiPropertyOptional({ nullable: true })
  description: string | null;

  @ApiPropertyOptional({ nullable: true })
  thumbnailUrl: string | null;

  @ApiPropertyOptional({ type: ProductCategorySummaryDto, nullable: true })
  category: ProductCategorySummaryDto | null;

  @ApiPropertyOptional({ type: ProductBrandSummaryDto, nullable: true })
  brand: ProductBrandSummaryDto | null;

  @ApiProperty({ type: [ProductSkuResponseDto] })
  skus: ProductSkuResponseDto[];

  static fromDomain(product: Product): ProductResponseDto {
    const dto = new ProductResponseDto();
    dto.id = product.id;
    dto.name = product.name;
    dto.slug = product.slug;
    dto.description = product.description;
    dto.thumbnailUrl = product.thumbnailUrl;
    dto.category = product.category
      ? { id: product.category.id, name: product.category.name, slug: product.category.slug }
      : null;
    dto.brand = product.brand
      ? { id: product.brand.id, name: product.brand.name, slug: product.brand.slug }
      : null;
    dto.skus = product.activeSkus().map(sku => ProductSkuResponseDto.fromDomain(sku));
    return dto;
  }
}

export class PaginationMetaDto {
  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  limit: number;

  @ApiProperty({ example: 1 })
  total: number;

  @ApiProperty({ example: 1 })
  totalPages: number;
}

export class PaginatedProductsResponseDto {
  @ApiProperty({ type: [ProductResponseDto] })
  items: ProductResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;

  static fromResult(result: PaginatedProductsResult): PaginatedProductsResponseDto {
    const dto = new PaginatedProductsResponseDto();
    dto.items = result.items.map(item => ProductResponseDto.fromDomain(item));
    dto.meta = result.meta;
    return dto;
  }
}
