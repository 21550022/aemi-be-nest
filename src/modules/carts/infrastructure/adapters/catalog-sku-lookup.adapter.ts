import { Inject, Injectable } from '@nestjs/common';
import {
  CATALOG_SKU_LOOKUP,
  type CatalogSkuLookupPort,
} from '../../../catalog/application/interfaces/inbound/catalog-sku-lookup.interface.js';
import type { SkuLookupPort } from '../../application/interfaces/outbound/sku-lookup.interface.js';
import type { CartSkuSnapshot } from '../../domain/models/cart-sku-snapshot.model.js';

@Injectable()
export class CatalogModuleSkuLookupAdapter implements SkuLookupPort {
  constructor(
    @Inject(CATALOG_SKU_LOOKUP)
    private readonly catalogSkuLookup: CatalogSkuLookupPort,
  ) {}

  async findBySkuId(skuId: string): Promise<CartSkuSnapshot | null> {
    const map = await this.catalogSkuLookup.findSkusByIds([skuId]);
    return map.get(skuId) ?? null;
  }

  async findBySkuIds(skuIds: readonly string[]): Promise<ReadonlyMap<string, CartSkuSnapshot>> {
    return this.catalogSkuLookup.findSkusByIds(skuIds);
  }
}
