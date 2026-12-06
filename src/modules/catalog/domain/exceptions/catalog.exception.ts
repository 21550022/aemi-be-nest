export class InvalidCatalogItemException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidCatalogItemException';
  }
}

export class ProductNotFoundException extends Error {
  constructor(identifier: string) {
    super(`Product not found: ${identifier}`);
    this.name = 'ProductNotFoundException';
  }
}

export class CategoryNotFoundException extends Error {
  constructor(identifier: string) {
    super(`Category not found: ${identifier}`);
    this.name = 'CategoryNotFoundException';
  }
}

export class BrandNotFoundException extends Error {
  constructor(identifier: string) {
    super(`Brand not found: ${identifier}`);
    this.name = 'BrandNotFoundException';
  }
}
