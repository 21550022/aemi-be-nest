export class SkuNotAvailableException extends Error {
  constructor(skuId: string) {
    super(`SKU is not available for sale: ${skuId}`);
    this.name = 'SkuNotAvailableException';
  }
}

export class MinimumOrderQuantityException extends Error {
  constructor(minOrderQty: number, actualQty: number) {
    super(`Quantity ${actualQty} is below minimum order quantity (${minOrderQty})`);
    this.name = 'MinimumOrderQuantityException';
  }
}

export class InsufficientStockException extends Error {
  constructor(availableQty: number, requestedQty: number) {
    super(`Requested quantity ${requestedQty} exceeds available stock (${availableQty})`);
    this.name = 'InsufficientStockException';
  }
}

export class CartItemNotFoundException extends Error {
  constructor(skuId: string) {
    super(`Cart item not found for SKU: ${skuId}`);
    this.name = 'CartItemNotFoundException';
  }
}

export class CartItemLimitExceededException extends Error {
  constructor(maxItems: number) {
    super(`Cart item limit exceeded (max ${maxItems} distinct SKUs)`);
    this.name = 'CartItemLimitExceededException';
  }
}
