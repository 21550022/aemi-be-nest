import { randomUUID } from 'node:crypto';
import { CartItemUnavailableReason } from '../enums/cart-item-unavailable-reason.enum.js';
import {
  CartItemLimitExceededException,
  CartItemNotFoundException,
  InsufficientStockException,
  MinimumOrderQuantityException,
  SkuNotAvailableException,
} from '../exceptions/cart.exception.js';
import type { CartSkuSnapshot } from './cart-sku-snapshot.model.js';

export const MAX_CART_ITEMS = 50;

export interface CartItemProps {
  id: string;
  skuId: string;
  quantity: number;
}

export interface EvaluatedCartItem {
  readonly id: string;
  readonly skuId: string;
  readonly productId: string;
  readonly productName: string;
  readonly productSlug: string;
  readonly skuCode: string;
  readonly skuName: string;
  readonly thumbnailUrl: string | null;
  readonly unitPrice: number;
  readonly quantity: number;
  readonly lineTotal: number;
  readonly stockQty: number;
  readonly minOrderQty: number;
  readonly isAvailable: boolean;
  readonly unavailableReason: CartItemUnavailableReason | null;
}

export interface EvaluatedCartSummary {
  readonly id: string;
  readonly userId: string;
  readonly items: readonly EvaluatedCartItem[];
  readonly subtotalAmount: number;
  readonly hasUnavailableItems: boolean;
}

export class Cart {
  readonly id: string;
  readonly userId: string;
  private readonly itemList: CartItemProps[];

  private constructor(id: string, userId: string, items: CartItemProps[]) {
    this.id = id;
    this.userId = userId;
    this.itemList = items.map(item => ({ ...item }));
  }

  static createEmpty(id: string, userId: string): Cart {
    return new Cart(id, userId, []);
  }

  static rehydrate(id: string, userId: string, items: readonly CartItemProps[]): Cart {
    return new Cart(id, userId, [...items]);
  }

  get items(): readonly CartItemProps[] {
    return this.itemList;
  }

  addItem(sku: CartSkuSnapshot, addQuantity: number): CartItemProps {
    if (!sku.isAvailableForSale) {
      throw new SkuNotAvailableException(sku.skuId);
    }

    if (!Number.isInteger(addQuantity) || addQuantity < 1) {
      throw new MinimumOrderQuantityException(sku.minOrderQty, addQuantity);
    }

    const existing = this.itemList.find(item => item.skuId === sku.skuId);
    if (!existing && this.itemList.length >= MAX_CART_ITEMS) {
      throw new CartItemLimitExceededException(MAX_CART_ITEMS);
    }

    const nextQuantity = (existing?.quantity ?? 0) + addQuantity;
    this.assertSaleableQuantity(sku, nextQuantity);

    if (existing) {
      existing.quantity = nextQuantity;
      return { ...existing };
    }

    const created: CartItemProps = {
      id: randomUUID(),
      skuId: sku.skuId,
      quantity: nextQuantity,
    };
    this.itemList.push(created);
    return { ...created };
  }

  updateItemQuantity(sku: CartSkuSnapshot, newQuantity: number): CartItemProps {
    const existing = this.itemList.find(item => item.skuId === sku.skuId);
    if (!existing) {
      throw new CartItemNotFoundException(sku.skuId);
    }

    if (!sku.isAvailableForSale) {
      throw new SkuNotAvailableException(sku.skuId);
    }

    this.assertSaleableQuantity(sku, newQuantity);
    existing.quantity = newQuantity;
    return { ...existing };
  }

  removeItem(skuId: string): void {
    const index = this.itemList.findIndex(item => item.skuId === skuId);
    if (index === -1) {
      throw new CartItemNotFoundException(skuId);
    }
    this.itemList.splice(index, 1);
  }

  evaluateAvailabilityAndSubtotal(
    skuSnapshots: ReadonlyMap<string, CartSkuSnapshot>,
  ): EvaluatedCartSummary {
    let subtotalAmount = 0;
    let hasUnavailableItems = false;

    const evaluatedItems: EvaluatedCartItem[] = this.itemList.map(item => {
      const sku = skuSnapshots.get(item.skuId);
      if (!sku || !sku.isAvailableForSale) {
        hasUnavailableItems = true;
        return {
          id: item.id,
          skuId: item.skuId,
          productId: sku?.productId ?? '',
          productName: sku?.productName ?? '',
          productSlug: sku?.productSlug ?? '',
          skuCode: sku?.skuCode ?? '',
          skuName: sku?.skuName ?? '',
          thumbnailUrl: sku?.thumbnailUrl ?? null,
          unitPrice: sku?.unitPrice ?? 0,
          quantity: item.quantity,
          lineTotal: 0,
          stockQty: sku?.stockQty ?? 0,
          minOrderQty: sku?.minOrderQty ?? 1,
          isAvailable: false,
          unavailableReason: CartItemUnavailableReason.INACTIVE,
        };
      }

      if (sku.stockQty === 0) {
        hasUnavailableItems = true;
        return {
          id: item.id,
          skuId: item.skuId,
          productId: sku.productId,
          productName: sku.productName,
          productSlug: sku.productSlug,
          skuCode: sku.skuCode,
          skuName: sku.skuName,
          thumbnailUrl: sku.thumbnailUrl,
          unitPrice: sku.unitPrice,
          quantity: item.quantity,
          lineTotal: sku.unitPrice * item.quantity,
          stockQty: sku.stockQty,
          minOrderQty: sku.minOrderQty,
          isAvailable: false,
          unavailableReason: CartItemUnavailableReason.OUT_OF_STOCK,
        };
      }

      if (item.quantity > sku.stockQty) {
        hasUnavailableItems = true;
        return {
          id: item.id,
          skuId: item.skuId,
          productId: sku.productId,
          productName: sku.productName,
          productSlug: sku.productSlug,
          skuCode: sku.skuCode,
          skuName: sku.skuName,
          thumbnailUrl: sku.thumbnailUrl,
          unitPrice: sku.unitPrice,
          quantity: item.quantity,
          lineTotal: sku.unitPrice * item.quantity,
          stockQty: sku.stockQty,
          minOrderQty: sku.minOrderQty,
          isAvailable: false,
          unavailableReason: CartItemUnavailableReason.INSUFFICIENT_STOCK,
        };
      }

      const lineTotal = sku.unitPrice * item.quantity;
      subtotalAmount += lineTotal;

      return {
        id: item.id,
        skuId: item.skuId,
        productId: sku.productId,
        productName: sku.productName,
        productSlug: sku.productSlug,
        skuCode: sku.skuCode,
        skuName: sku.skuName,
        thumbnailUrl: sku.thumbnailUrl,
        unitPrice: sku.unitPrice,
        quantity: item.quantity,
        lineTotal,
        stockQty: sku.stockQty,
        minOrderQty: sku.minOrderQty,
        isAvailable: true,
        unavailableReason: null,
      };
    });

    return {
      id: this.id,
      userId: this.userId,
      items: evaluatedItems,
      subtotalAmount,
      hasUnavailableItems,
    };
  }

  private assertSaleableQuantity(sku: CartSkuSnapshot, quantity: number): void {
    if (!Number.isInteger(quantity) || quantity < sku.minOrderQty) {
      throw new MinimumOrderQuantityException(sku.minOrderQty, quantity);
    }

    if (quantity > sku.stockQty) {
      throw new InsufficientStockException(sku.stockQty, quantity);
    }
  }
}
