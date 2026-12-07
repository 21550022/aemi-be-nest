import type { CartSkuSnapshot } from '../../../domain/models/cart-sku-snapshot.model.js';

export const SKU_LOOKUP_PORT = Symbol('SKU_LOOKUP_PORT');

export interface SkuLookupPort {
  findBySkuId(skuId: string): Promise<CartSkuSnapshot | null>;
  findBySkuIds(skuIds: readonly string[]): Promise<ReadonlyMap<string, CartSkuSnapshot>>;
}
