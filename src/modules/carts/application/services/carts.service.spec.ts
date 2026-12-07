import { describe, expect, it } from 'vitest';
import { CartItemUnavailableReason } from '../../domain/enums/cart-item-unavailable-reason.enum.js';
import {
  InsufficientStockException,
  MinimumOrderQuantityException,
  SkuNotAvailableException,
} from '../../domain/exceptions/cart.exception.js';
import type { CartSkuSnapshot } from '../../domain/models/cart-sku-snapshot.model.js';
import { Cart } from '../../domain/models/cart.model.js';
import type { CartsRepository } from '../interfaces/outbound/carts-repository.interface.js';
import type { SkuLookupPort } from '../interfaces/outbound/sku-lookup.interface.js';
import { CartsService } from './carts.service.js';

class InMemoryCartsRepository implements CartsRepository {
  private readonly carts = new Map<string, Cart>();
  private seq = 0;

  async findByUserId(userId: string): Promise<Cart | null> {
    const cart = this.carts.get(userId);
    return cart ? Cart.rehydrate(cart.id, cart.userId, cart.items) : null;
  }

  async findOrCreateByUserId(userId: string): Promise<Cart> {
    const existing = await this.findByUserId(userId);
    if (existing) {
      return existing;
    }
    this.seq += 1;
    const created = Cart.createEmpty(`cart-${this.seq}`, userId);
    this.carts.set(userId, created);
    return Cart.rehydrate(created.id, created.userId, created.items);
  }

  async save(cart: Cart): Promise<Cart> {
    const copy = Cart.rehydrate(cart.id, cart.userId, cart.items);
    this.carts.set(cart.userId, copy);
    return Cart.rehydrate(copy.id, copy.userId, copy.items);
  }

  async clearItems(userId: string): Promise<Cart | null> {
    const existing = this.carts.get(userId);
    if (!existing) {
      return null;
    }
    const cleared = Cart.createEmpty(existing.id, userId);
    this.carts.set(userId, cleared);
    return Cart.rehydrate(cleared.id, cleared.userId, []);
  }
}

class FakeSkuLookupPort implements SkuLookupPort {
  constructor(private readonly skus: Map<string, CartSkuSnapshot>) {}

  async findBySkuId(skuId: string): Promise<CartSkuSnapshot | null> {
    return this.skus.get(skuId) ?? null;
  }

  async findBySkuIds(skuIds: readonly string[]): Promise<ReadonlyMap<string, CartSkuSnapshot>> {
    const result = new Map<string, CartSkuSnapshot>();
    for (const id of skuIds) {
      const sku = this.skus.get(id);
      if (sku) {
        result.set(id, sku);
      }
    }
    return result;
  }
}

const makeSku = (overrides: Partial<CartSkuSnapshot> = {}): CartSkuSnapshot => ({
  skuId: 'sku-1',
  productId: 'prod-1',
  productName: 'Serum Hyalu B5',
  productSlug: 'serum-hyalu-b5',
  skuCode: 'LRP-B5-30ML',
  skuName: 'Chai 30ml',
  thumbnailUrl: null,
  unitPrice: 520_000,
  stockQty: 100,
  minOrderQty: 5,
  isAvailableForSale: true,
  ...overrides,
});

describe('CartsService', () => {
  it('AC-2: user chưa có cart trả về giỏ rỗng', async () => {
    const service = new CartsService(
      new InMemoryCartsRepository(),
      new FakeSkuLookupPort(new Map()),
    );
    const cart = await service.getCart('u-1');

    expect(cart.items).toEqual([]);
    expect(cart.subtotalAmount).toBe(0);
    expect(cart.hasUnavailableItems).toBe(false);
  });

  it('AC-3, AC-8: thêm, cộng dồn, cập nhật, xóa item và xóa sạch giỏ', async () => {
    const skus = new Map<string, CartSkuSnapshot>([['sku-1', makeSku()]]);
    const service = new CartsService(new InMemoryCartsRepository(), new FakeSkuLookupPort(skus));

    await service.addItem('u-1', 'sku-1', 5);
    const accumulated = await service.addItem('u-1', 'sku-1', 3);
    expect(accumulated.items[0]?.quantity).toBe(8);
    expect(accumulated.subtotalAmount).toBe(4_160_000);

    const updated = await service.updateItemQuantity('u-1', 'sku-1', 10);
    expect(updated.items[0]?.quantity).toBe(10);
    expect(updated.subtotalAmount).toBe(5_200_000);

    const afterRemove = await service.removeItem('u-1', 'sku-1');
    expect(afterRemove.items).toEqual([]);

    await service.addItem('u-1', 'sku-1', 5);
    const afterClear = await service.clearCart('u-1');
    expect(afterClear.items).toEqual([]);
    expect(afterClear.subtotalAmount).toBe(0);
  });

  it('AC-4, AC-5: chặn dưới MOQ, vượt tồn kho và SKU không tồn tại', async () => {
    const skus = new Map<string, CartSkuSnapshot>([
      ['sku-1', makeSku({ stockQty: 10, minOrderQty: 5 })],
    ]);
    const service = new CartsService(new InMemoryCartsRepository(), new FakeSkuLookupPort(skus));

    await expect(service.addItem('u-1', 'sku-missing', 5)).rejects.toThrow(
      SkuNotAvailableException,
    );
    await expect(service.addItem('u-1', 'sku-1', 2)).rejects.toThrow(MinimumOrderQuantityException);
    await expect(service.addItem('u-1', 'sku-1', 11)).rejects.toThrow(InsufficientStockException);
  });

  it('AC-7: GET /cart phản ánh đúng trạng thái OUT_OF_STOCK khi tồn kho thay đổi', async () => {
    const skus = new Map<string, CartSkuSnapshot>([['sku-1', makeSku()]]);
    const service = new CartsService(new InMemoryCartsRepository(), new FakeSkuLookupPort(skus));

    await service.addItem('u-1', 'sku-1', 5);
    skus.set('sku-1', makeSku({ stockQty: 0 }));

    const cart = await service.getCart('u-1');
    expect(cart.hasUnavailableItems).toBe(true);
    expect(cart.subtotalAmount).toBe(0);
    expect(cart.items[0]?.isAvailable).toBe(false);
    expect(cart.items[0]?.unavailableReason).toBe(CartItemUnavailableReason.OUT_OF_STOCK);
  });
});
