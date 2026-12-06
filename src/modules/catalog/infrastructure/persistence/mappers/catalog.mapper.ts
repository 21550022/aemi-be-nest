import { Brand } from '../../../domain/models/brand.model.js';
import { Category } from '../../../domain/models/category.model.js';
import { ProductSku } from '../../../domain/models/product-sku.model.js';
import { Product } from '../../../domain/models/product.model.js';
import type { BrandEntity } from '../entities/brand.entity.js';
import type { CategoryEntity } from '../entities/category.entity.js';
import type { ProductSkuEntity } from '../entities/product-sku.entity.js';
import type { ProductEntity } from '../entities/product.entity.js';

export class CatalogMapper {
  static toCategoryDomain(entity: CategoryEntity): Category {
    return Category.create({
      id: entity.id,
      parentId: entity.parentId,
      name: entity.name,
      slug: entity.slug,
      sortOrder: entity.sortOrder,
      isActive: entity.isActive,
    });
  }

  static toBrandDomain(entity: BrandEntity): Brand {
    return Brand.create({
      id: entity.id,
      name: entity.name,
      slug: entity.slug,
      logoUrl: entity.logoUrl,
      isActive: entity.isActive,
    });
  }

  static toProductSkuDomain(entity: ProductSkuEntity): ProductSku {
    return ProductSku.create({
      id: entity.id,
      productId: entity.productId,
      skuCode: entity.skuCode,
      name: entity.name,
      price: Number(entity.price),
      compareAtPrice: entity.compareAtPrice !== null ? Number(entity.compareAtPrice) : null,
      stockQty: entity.stockQty,
      minOrderQty: entity.minOrderQty,
      isActive: entity.isActive,
    });
  }

  static toProductDomain(entity: ProductEntity): Product {
    return Product.create({
      id: entity.id,
      categoryId: entity.categoryId,
      brandId: entity.brandId,
      name: entity.name,
      slug: entity.slug,
      description: entity.description,
      thumbnailUrl: entity.thumbnailUrl,
      status: entity.status,
      category: entity.category ? CatalogMapper.toCategoryDomain(entity.category) : undefined,
      brand: entity.brand ? CatalogMapper.toBrandDomain(entity.brand) : undefined,
      skus: entity.skus ? entity.skus.map(sku => CatalogMapper.toProductSkuDomain(sku)) : [],
    });
  }
}
