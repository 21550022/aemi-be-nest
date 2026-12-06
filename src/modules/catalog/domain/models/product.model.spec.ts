import { describe, expect, it } from 'vitest';
import { ProductStatus } from '../enums/product-status.enum.js';
import { ProductSku } from './product-sku.model.js';
import { Product } from './product.model.js';

const makeSku = (id: string, isActive: boolean, stockQty = 10): ProductSku =>
  ProductSku.create({
    id,
    productId: 'prod-1',
    skuCode: `SKU-${id.toUpperCase()}`,
    name: `Variant ${id}`,
    price: 520_000,
    compareAtPrice: 680_000,
    stockQty,
    minOrderQty: 5,
    isActive,
  });

describe('Product (Shopfront Visibility)', () => {
  it.each<[string, string, ProductStatus, ProductSku[], boolean, string[]]>([
    [
      'ACTIVE có cả SKU active và inactive -> hiển thị và lọc bỏ SKU inactive',
      'BR-1',
      ProductStatus.ACTIVE,
      [makeSku('1', true, 100), makeSku('2', false, 50)],
      true,
      ['1'],
    ],
    [
      'ACTIVE có SKU active nhưng stockQty = 0 -> vẫn hiển thị để báo hết hàng',
      'BR-2',
      ProductStatus.ACTIVE,
      [makeSku('1', true, 0)],
      true,
      ['1'],
    ],
    [
      'ACTIVE nhưng mọi SKU đều isActive = false -> ẩn khỏi Shopfront',
      'BR-1',
      ProductStatus.ACTIVE,
      [makeSku('1', false, 10)],
      false,
      [],
    ],
    [
      'ACTIVE nhưng chưa có SKU nào -> ẩn khỏi Shopfront',
      'BR-1',
      ProductStatus.ACTIVE,
      [],
      false,
      [],
    ],
    [
      'DRAFT dù có SKU active -> ẩn khỏi Shopfront',
      'BR-1',
      ProductStatus.DRAFT,
      [makeSku('1', true, 10)],
      false,
      ['1'],
    ],
    [
      'ARCHIVED dù có SKU active -> ẩn khỏi Shopfront',
      'BR-1',
      ProductStatus.ARCHIVED,
      [makeSku('1', true, 10)],
      false,
      ['1'],
    ],
  ])('%s [%s]', (_caseName, _brId, status, skus, expectedVisible, expectedActiveSkuIds) => {
    const product = Product.create({
      id: 'prod-1',
      categoryId: 'cat-2',
      brandId: 'br-1',
      name: 'Serum Hyalu B5',
      slug: 'serum-hyalu-b5',
      description: 'Serum phục hồi da',
      thumbnailUrl: null,
      status,
      skus,
    });

    expect(product.isVisibleOnShopfront()).toBe(expectedVisible);
    expect(product.activeSkus().map(sku => sku.id)).toEqual(expectedActiveSkuIds);
  });
});
