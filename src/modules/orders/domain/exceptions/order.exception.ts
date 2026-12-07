export class EmptyCartException extends Error {
  constructor() {
    super('Cannot checkout with an empty cart');
    this.name = 'EmptyCartException';
  }
}

export class CheckoutAddressRequiredException extends Error {
  constructor() {
    super('Shipping address is required for checkout');
    this.name = 'CheckoutAddressRequiredException';
  }
}

export class OrderAddressNotFoundException extends Error {
  constructor(addressId: string) {
    super(`Shipping address not found: ${addressId}`);
    this.name = 'OrderAddressNotFoundException';
  }
}

export class OrderSkuUnavailableException extends Error {
  constructor(skuId: string) {
    super(`SKU is not available for checkout: ${skuId}`);
    this.name = 'OrderSkuUnavailableException';
  }
}

export class OrderMinimumOrderQuantityException extends Error {
  constructor(skuCode: string, minOrderQty: number, actualQty: number) {
    super(`SKU ${skuCode} quantity ${actualQty} is below minimum order quantity (${minOrderQty})`);
    this.name = 'OrderMinimumOrderQuantityException';
  }
}

export class OrderInsufficientStockException extends Error {
  constructor(skuCode: string, availableQty: number, requestedQty: number) {
    super(
      `SKU ${skuCode} requested quantity ${requestedQty} exceeds available stock (${availableQty})`,
    );
    this.name = 'OrderInsufficientStockException';
  }
}

export class OrderNotFoundException extends Error {
  constructor(orderId: string) {
    super(`Order not found: ${orderId}`);
    this.name = 'OrderNotFoundException';
  }
}

export class OrderCannotBeCancelledException extends Error {
  constructor(orderId: string, status: string) {
    super(`Order ${orderId} cannot be cancelled in status ${status}`);
    this.name = 'OrderCannotBeCancelledException';
  }
}
