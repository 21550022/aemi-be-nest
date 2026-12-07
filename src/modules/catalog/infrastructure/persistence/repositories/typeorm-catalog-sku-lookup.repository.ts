import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type {
  CatalogSkuLookupItem,
  CatalogSkuLookupPort,
} from '../../../application/interfaces/inbound/catalog-sku-lookup.interface.js';
import { ProductStatus } from '../../../domain/enums/product-status.enum.js';
import { ProductSkuEntity } from '../entities/product-sku.entity.js';

@Injectable()
export class TypeormCatalogSkuLookupRepository implements CatalogSkuLookupPort {
  constructor(
    @InjectRepository(ProductSkuEntity)
    private readonly skuRepo: Repository<ProductSkuEntity>,
  ) {}

  async findSkusByIds(
    skuIds: readonly string[],
  ): Promise<ReadonlyMap<string, CatalogSkuLookupItem>> {
    if (skuIds.length === 0) {
      return new Map();
    }

    const entities = await this.skuRepo.find({
      where: { id: In([...skuIds]) },
      relations: {
        product: {
          category: true,
          brand: true,
        },
      },
    });

    const result = new Map<string, CatalogSkuLookupItem>();
    for (const sku of entities) {
      const product = sku.product;
      const isAvailableForSale = Boolean(
        sku.isActive &&
        product &&
        product.status === ProductStatus.ACTIVE &&
        product.category?.isActive &&
        product.brand?.isActive,
      );

      result.set(sku.id, {
        skuId: sku.id,
        productId: sku.productId,
        productName: product?.name ?? '',
        productSlug: product?.slug ?? '',
        skuCode: sku.skuCode,
        skuName: sku.name,
        thumbnailUrl: product?.thumbnailUrl ?? null,
        unitPrice: Number(sku.price),
        stockQty: sku.stockQty,
        minOrderQty: sku.minOrderQty,
        isAvailableForSale,
      });
    }

    return result;
  }
}
