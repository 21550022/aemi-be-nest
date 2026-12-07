export interface CartSkuSnapshot {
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
