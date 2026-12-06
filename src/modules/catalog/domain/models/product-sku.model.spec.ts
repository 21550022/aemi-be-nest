import { describe, expect, it } from 'vitest';
import { InvalidCatalogItemException } from '../exceptions/catalog.exception.js';
import { ProductSku } from './product-sku.model.js';

const baseProps = {
  id: 'sku-1',
  productId: 'prod-1',
  skuCode: 'LRP-B5-30ML',
  name: 'Chai 30ml',
  price: 520_000,
  compareAtPrice: 680_000 as number | null,
  stockQty: 100,
  minOrderQty: 5,
  isActive: true,
};

describe('ProductSku', () => {
  it.each<
    [
      string,
      string,
      Partial<typeof baseProps>,
      { price: number; compareAtPrice: number | null; outOfStock: boolean },
    ]
  >([
    [
      'happy path SKU bán sỉ chuẩn',
      'BR-3',
      {},
      { price: 520_000, compareAtPrice: 680_000, outOfStock: false },
    ],
    [
      'biên compareAtPrice bằng đúng price',
      'BR-3',
      { compareAtPrice: 520_000 },
      { price: 520_000, compareAtPrice: 520_000, outOfStock: false },
    ],
    [
      'biên compareAtPrice = null',
      'BR-3',
      { compareAtPrice: null },
      { price: 520_000, compareAtPrice: null, outOfStock: false },
    ],
    [
      'biên stockQty = 0 vẫn hợp lệ và báo hết hàng',
      'BR-2',
      { stockQty: 0 },
      { price: 520_000, compareAtPrice: 680_000, outOfStock: true },
    ],
    [
      'biên minOrderQty = 1 hợp lệ',
      'BR-3',
      { minOrderQty: 1 },
      { price: 520_000, compareAtPrice: 680_000, outOfStock: false },
    ],
  ])('%s [%s]', (_caseName, _brId, overrides, expected) => {
    const sku = ProductSku.create({ ...baseProps, ...overrides });
    expect(sku.price.toNumber()).toBe(expected.price);
    expect(sku.compareAtPrice?.toNumber() ?? null).toBe(expected.compareAtPrice);
    expect(sku.isOutOfStock()).toBe(expected.outOfStock);
  });

  it.each<[string, string, Partial<typeof baseProps>]>([
    ['từ chối skuCode rỗng', 'BR-3', { skuCode: '   ' }],
    ['từ chối name rỗng', 'BR-3', { name: '' }],
    ['từ chối compareAtPrice nhỏ hơn price', 'BR-3', { price: 520_000, compareAtPrice: 500_000 }],
    ['từ chối stockQty âm', 'BR-3', { stockQty: -1 }],
    ['từ chối minOrderQty = 0', 'BR-3', { minOrderQty: 0 }],
    ['từ chối minOrderQty âm', 'BR-3', { minOrderQty: -5 }],
  ])('%s [%s]', (_caseName, _brId, overrides) => {
    expect(() => ProductSku.create({ ...baseProps, ...overrides })).toThrow(
      InvalidCatalogItemException,
    );
  });
});
