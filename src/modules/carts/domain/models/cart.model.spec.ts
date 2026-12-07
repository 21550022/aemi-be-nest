import { describe, expect, it } from 'vitest';
import { CartItemUnavailableReason } from '../enums/cart-item-unavailable-reason.enum.js';
import {
  CartItemLimitExceededException,
  CartItemNotFoundException,
  InsufficientStockException,
  MinimumOrderQuantityException,
  SkuNotAvailableException,
} from '../exceptions/cart.exception.js';
import type { CartSkuSnapshot } from './cart-sku-snapshot.model.js';
import { Cart, MAX_CART_ITEMS } from './cart.model.js';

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

describe('Cart Aggregate (Domain)', () => {
  it.each<[string, string, number[], Partial<CartSkuSnapshot>, number]>([
    ['happy path thêm mới đúng MOQ', 'AC-3', [5], {}, 5],
    ['happy path cộng dồn 5 + 3 = 8', 'AC-3', [5, 3], {}, 8],
    ['biên bằng đúng stockQty = 100', 'BR-2', [60, 40], {}, 100],
  ])('addItem %s [%s]', (_caseName, _acId, quantities, skuOverrides, expectedQty) => {
    const cart = Cart.createEmpty('cart-1', 'user-1');
    const sku = makeSku(skuOverrides);

    for (const qty of quantities) {
      cart.addItem(sku, qty);
    }

    expect(cart.items.find(item => item.skuId === sku.skuId)?.quantity).toBe(expectedQty);
  });

  it.each<[string, string, number[], Partial<CartSkuSnapshot>, new (...args: never[]) => Error]>([
    [
      'từ chối khi SKU không active',
      'BR-2',
      [5],
      { isAvailableForSale: false },
      SkuNotAvailableException,
    ],
    ['từ chối khi quantity = 0', 'BR-2', [0], {}, MinimumOrderQuantityException],
    [
      'từ chối khi quantity < minOrderQty',
      'AC-4',
      [4],
      { minOrderQty: 5 },
      MinimumOrderQuantityException,
    ],
    [
      'từ chối khi quantity > stockQty',
      'AC-5',
      [101],
      { stockQty: 100 },
      InsufficientStockException,
    ],
    [
      'từ chối khi cộng dồn vượt stockQty',
      'AC-5',
      [98, 3],
      { stockQty: 100 },
      InsufficientStockException,
    ],
  ])('addItem %s [%s]', (_caseName, _acId, quantities, skuOverrides, ExpectedError) => {
    const cart = Cart.createEmpty('cart-1', 'user-1');
    const sku = makeSku(skuOverrides);

    expect(() => {
      for (const qty of quantities) {
        cart.addItem(sku, qty);
      }
    }).toThrow(ExpectedError);
  });

  it('AC-9 & BR-5: tối đa 50 dòng SKU khác nhau, thêm SKU thứ 51 ném CartItemLimitExceededException nhưng cộng dồn SKU đã có vẫn hợp lệ', () => {
    const cart = Cart.createEmpty('cart-1', 'user-1');

    for (let i = 1; i <= MAX_CART_ITEMS; i += 1) {
      cart.addItem(makeSku({ skuId: `sku-${i}`, skuCode: `SKU-${i}`, minOrderQty: 1 }), 1);
    }
    expect(cart.items).toHaveLength(50);

    expect(() =>
      cart.addItem(makeSku({ skuId: 'sku-51', skuCode: 'SKU-51', minOrderQty: 1 }), 1),
    ).toThrow(CartItemLimitExceededException);

    cart.addItem(makeSku({ skuId: 'sku-1', skuCode: 'SKU-1', minOrderQty: 1 }), 2);
    expect(cart.items.find(item => item.skuId === 'sku-1')?.quantity).toBe(3);
  });

  it.each<[string, string, number, Partial<CartSkuSnapshot>, new (...args: never[]) => Error]>([
    ['từ chối update quantity = 0', 'AC-6', 0, {}, MinimumOrderQuantityException],
    [
      'từ chối update quantity < minOrderQty',
      'BR-2',
      4,
      { minOrderQty: 5 },
      MinimumOrderQuantityException,
    ],
    [
      'từ chối update quantity > stockQty',
      'AC-5',
      11,
      { stockQty: 10 },
      InsufficientStockException,
    ],
    [
      'từ chối update khi SKU ngừng bán',
      'BR-2',
      5,
      { isAvailableForSale: false },
      SkuNotAvailableException,
    ],
  ])('updateItemQuantity %s [%s]', (_caseName, _acId, newQty, skuOverrides, ExpectedError) => {
    const cart = Cart.rehydrate('cart-1', 'user-1', [{ id: 'ci-1', skuId: 'sku-1', quantity: 5 }]);
    const sku = makeSku(skuOverrides);

    expect(() => cart.updateItemQuantity(sku, newQty)).toThrow(ExpectedError);
  });

  it('updateItemQuantity ném CartItemNotFoundException nếu SKU chưa có trong giỏ', () => {
    const cart = Cart.createEmpty('cart-1', 'user-1');
    expect(() => cart.updateItemQuantity(makeSku(), 5)).toThrow(CartItemNotFoundException);
  });

  it('AC-7 & BR-4: evaluateAvailabilityAndSubtotal chỉ cộng subtotal các item hợp lệ và gắn đúng unavailableReason', () => {
    const cart = Cart.rehydrate('cart-1', 'user-1', [
      { id: 'ci-1', skuId: 'sku-ok', quantity: 5 },
      { id: 'ci-2', skuId: 'sku-inactive', quantity: 2 },
      { id: 'ci-3', skuId: 'sku-oos', quantity: 3 },
      { id: 'ci-4', skuId: 'sku-low', quantity: 10 },
    ]);

    const snapshotMap = new Map<string, CartSkuSnapshot>([
      [
        'sku-ok',
        makeSku({ skuId: 'sku-ok', unitPrice: 520_000, stockQty: 100, isAvailableForSale: true }),
      ],
      [
        'sku-inactive',
        makeSku({ skuId: 'sku-inactive', unitPrice: 300_000, isAvailableForSale: false }),
      ],
      [
        'sku-oos',
        makeSku({ skuId: 'sku-oos', unitPrice: 400_000, stockQty: 0, isAvailableForSale: true }),
      ],
      [
        'sku-low',
        makeSku({ skuId: 'sku-low', unitPrice: 100_000, stockQty: 4, isAvailableForSale: true }),
      ],
    ]);

    const summary = cart.evaluateAvailabilityAndSubtotal(snapshotMap);

    expect(summary.subtotalAmount).toBe(2_600_000);
    expect(summary.hasUnavailableItems).toBe(true);
    expect(summary.items.map(i => [i.skuId, i.isAvailable, i.unavailableReason])).toEqual([
      ['sku-ok', true, null],
      ['sku-inactive', false, CartItemUnavailableReason.INACTIVE],
      ['sku-oos', false, CartItemUnavailableReason.OUT_OF_STOCK],
      ['sku-low', false, CartItemUnavailableReason.INSUFFICIENT_STOCK],
    ]);
  });
});
