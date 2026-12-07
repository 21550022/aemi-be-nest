export const CATALOG_SKU_LOOKUP = Symbol('CATALOG_SKU_LOOKUP');

export interface CatalogSkuLookupItem {
  readonly skuId: string;
  readonly productId: string;
  readonly productName: string;
  readonly productSlug: string;
  readonly skuCode: string;
  readonly skuName: string;
  readonly thumbnailUrl: string | null;
  readonly unitPrice: number;
  readonly stockQty: number;
  readonly minOrderQty: number;
  readonly isAvailableForSale: boolean;
}

export interface CatalogSkuLookupPort {
  findSkusByIds(skuIds: readonly string[]): Promise<ReadonlyMap<string, CatalogSkuLookupItem>>;
}
