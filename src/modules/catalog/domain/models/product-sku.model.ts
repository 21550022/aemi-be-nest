import { InvalidCatalogItemException } from '../exceptions/catalog.exception.js';
import { Money } from './money.model.js';

export interface CreateProductSkuProps {
  id: string;
  productId: string;
  skuCode: string;
  name: string;
  price: number;
  compareAtPrice: number | null;
  stockQty: number;
  minOrderQty: number;
  isActive: boolean;
}

export class ProductSku {
  readonly id: string;
  readonly productId: string;
  readonly skuCode: string;
  readonly name: string;
  readonly price: Money;
  readonly compareAtPrice: Money | null;
  readonly stockQty: number;
  readonly minOrderQty: number;
  readonly isActive: boolean;

  private constructor(props: {
    id: string;
    productId: string;
    skuCode: string;
    name: string;
    price: Money;
    compareAtPrice: Money | null;
    stockQty: number;
    minOrderQty: number;
    isActive: boolean;
  }) {
    this.id = props.id;
    this.productId = props.productId;
    this.skuCode = props.skuCode;
    this.name = props.name;
    this.price = props.price;
    this.compareAtPrice = props.compareAtPrice;
    this.stockQty = props.stockQty;
    this.minOrderQty = props.minOrderQty;
    this.isActive = props.isActive;
  }

  static create(props: CreateProductSkuProps): ProductSku {
    const skuCode = props.skuCode.trim();
    const name = props.name.trim();

    if (!skuCode) {
      throw new InvalidCatalogItemException('SKU code must not be empty');
    }

    if (!name) {
      throw new InvalidCatalogItemException('SKU name must not be empty');
    }

    const price = Money.ofVnd(props.price);
    const compareAtPrice = props.compareAtPrice !== null ? Money.ofVnd(props.compareAtPrice) : null;

    if (compareAtPrice !== null && compareAtPrice.isLessThan(price)) {
      throw new InvalidCatalogItemException(
        'compareAtPrice must be greater than or equal to price',
      );
    }

    if (!Number.isInteger(props.stockQty) || props.stockQty < 0) {
      throw new InvalidCatalogItemException('stockQty must be a non-negative integer');
    }

    if (!Number.isInteger(props.minOrderQty) || props.minOrderQty < 1) {
      throw new InvalidCatalogItemException('minOrderQty must be an integer >= 1');
    }

    return new ProductSku({
      id: props.id,
      productId: props.productId,
      skuCode,
      name,
      price,
      compareAtPrice,
      stockQty: props.stockQty,
      minOrderQty: props.minOrderQty,
      isActive: props.isActive,
    });
  }

  isOutOfStock(): boolean {
    return this.stockQty === 0;
  }
}
