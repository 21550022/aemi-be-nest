import { describe, expect, it } from 'vitest';
import { ProductStatus } from '../../domain/enums/product-status.enum.js';
import { ProductNotFoundException } from '../../domain/exceptions/catalog.exception.js';
import { Brand } from '../../domain/models/brand.model.js';
import { Category } from '../../domain/models/category.model.js';
import { ProductSku } from '../../domain/models/product-sku.model.js';
import { Product } from '../../domain/models/product.model.js';
import type {
  CatalogRepository,
  FindShopfrontProductsQuery,
  FindShopfrontProductsResult,
} from '../interfaces/outbound/catalog-repository.interface.js';
import { CatalogQueryService } from './catalog-query.service.js';

class InMemoryCatalogRepository implements CatalogRepository {
  lastQuery: FindShopfrontProductsQuery | null = null;

  constructor(
    private readonly categories: Category[],
    private readonly brands: Brand[],
    private readonly products: Product[],
  ) {}

  async findActiveCategories(): Promise<readonly Category[]> {
    return this.categories
      .filter(category => category.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  }

  async findActiveBrands(): Promise<readonly Brand[]> {
    return this.brands.filter(brand => brand.isActive).sort((a, b) => a.name.localeCompare(b.name));
  }

  async findShopfrontProducts(
    query: FindShopfrontProductsQuery,
  ): Promise<FindShopfrontProductsResult> {
    this.lastQuery = query;
    const visible = this.products.filter(product => product.isVisibleOnShopfront());

    let filtered = visible;
    if (query.categorySlug) {
      const target = this.categories.find(c => c.slug === query.categorySlug && c.isActive);
      if (!target) {
        return { items: [], total: 0 };
      }
      const childIds = this.categories
        .filter(c => c.parentId === target.id && c.isActive)
        .map(c => c.id);
      const allowedCategoryIds = new Set([target.id, ...childIds]);
      filtered = filtered.filter(p => allowedCategoryIds.has(p.categoryId));
    }

    if (query.q) {
      const needle = query.q.toLowerCase();
      filtered = filtered.filter(
        p =>
          p.name.toLowerCase().includes(needle) ||
          p.activeSkus().some(s => s.skuCode.toLowerCase().includes(needle)),
      );
    }

    const start = (query.page - 1) * query.limit;
    return {
      items: filtered.slice(start, start + query.limit),
      total: filtered.length,
    };
  }

  async findShopfrontProductBySlug(slug: string): Promise<Product | null> {
    return this.products.find(product => product.slug === slug) ?? null;
  }
}

const makeFixture = () => {
  const catParent = Category.create({
    id: 'cat-1',
    parentId: null,
    name: 'Chăm sóc da',
    slug: 'cham-soc-da',
    sortOrder: 1,
    isActive: true,
  });
  const catChild = Category.create({
    id: 'cat-2',
    parentId: 'cat-1',
    name: 'Serum & Đặc trị',
    slug: 'serum-dac-tri',
    sortOrder: 2,
    isActive: true,
  });
  const catInactive = Category.create({
    id: 'cat-3',
    parentId: null,
    name: 'Ẩn',
    slug: 'an',
    sortOrder: 3,
    isActive: false,
  });

  const brandActive = Brand.create({
    id: 'br-1',
    name: 'La Roche-Posay',
    slug: 'la-roche-posay',
    logoUrl: null,
    isActive: true,
  });
  const brandInactive = Brand.create({
    id: 'br-2',
    name: 'Hidden Brand',
    slug: 'hidden-brand',
    logoUrl: null,
    isActive: false,
  });

  const activeProduct = Product.create({
    id: 'prod-1',
    categoryId: 'cat-2',
    brandId: 'br-1',
    name: 'Serum Hyalu B5',
    slug: 'serum-hyalu-b5',
    description: 'Phục hồi da',
    thumbnailUrl: null,
    status: ProductStatus.ACTIVE,
    category: catChild,
    brand: brandActive,
    skus: [
      ProductSku.create({
        id: 'sku-1',
        productId: 'prod-1',
        skuCode: 'LRP-B5-30ML',
        name: 'Chai 30ml',
        price: 520_000,
        compareAtPrice: 680_000,
        stockQty: 100,
        minOrderQty: 5,
        isActive: true,
      }),
      ProductSku.create({
        id: 'sku-2',
        productId: 'prod-1',
        skuCode: 'LRP-B5-OLD',
        name: 'Bản cũ',
        price: 490_000,
        compareAtPrice: null,
        stockQty: 0,
        minOrderQty: 1,
        isActive: false,
      }),
    ],
  });

  const draftProduct = Product.create({
    id: 'prod-2',
    categoryId: 'cat-2',
    brandId: 'br-1',
    name: 'Serum Retinol B3',
    slug: 'serum-retinol-b3',
    description: null,
    thumbnailUrl: null,
    status: ProductStatus.DRAFT,
    category: catChild,
    brand: brandActive,
    skus: [
      ProductSku.create({
        id: 'sku-3',
        productId: 'prod-2',
        skuCode: 'LRP-RET-30ML',
        name: 'Chai 30ml',
        price: 600_000,
        compareAtPrice: null,
        stockQty: 10,
        minOrderQty: 2,
        isActive: true,
      }),
    ],
  });

  const noActiveSkuProduct = Product.create({
    id: 'prod-3',
    categoryId: 'cat-2',
    brandId: 'br-1',
    name: 'Sản phẩm tắt hết SKU',
    slug: 'san-pham-tat-het-sku',
    description: null,
    thumbnailUrl: null,
    status: ProductStatus.ACTIVE,
    category: catChild,
    brand: brandActive,
    skus: [
      ProductSku.create({
        id: 'sku-4',
        productId: 'prod-3',
        skuCode: 'LRP-OFF-1',
        name: 'Ngừng bán',
        price: 300_000,
        compareAtPrice: null,
        stockQty: 5,
        minOrderQty: 1,
        isActive: false,
      }),
    ],
  });

  const repo = new InMemoryCatalogRepository(
    [catParent, catChild, catInactive],
    [brandActive, brandInactive],
    [activeProduct, draftProduct, noActiveSkuProduct],
  );
  const service = new CatalogQueryService(repo);
  return { repo, service };
};

describe('CatalogQueryService', () => {
  it('AC-1: dựng cây danh mục chỉ gồm category isActive = true', async () => {
    const { service } = makeFixture();
    const tree = await service.listCategories();

    expect(tree).toHaveLength(1);
    expect(tree[0]?.slug).toBe('cham-soc-da');
    expect(tree[0]?.children.map(c => c.slug)).toEqual(['serum-dac-tri']);
  });

  it('AC-2: chỉ trả brand isActive = true', async () => {
    const { service } = makeFixture();
    const brands = await service.listBrands();

    expect(brands.map(b => b.slug)).toEqual(['la-roche-posay']);
  });

  it('AC-3, AC-4, AC-5, BR-5: lọc danh mục cha, tìm kiếm theo SKU/tên và giới hạn limit <= 100', async () => {
    const { service, repo } = makeFixture();

    const result = await service.listProducts({
      page: 0,
      limit: 500,
      categorySlug: 'cham-soc-da',
      q: '  LRP-B5  ',
    });

    expect(repo.lastQuery).toEqual({
      page: 1,
      limit: 100,
      categorySlug: 'cham-soc-da',
      categoryId: undefined,
      brandSlug: undefined,
      brandId: undefined,
      q: 'LRP-B5',
    });
    expect(result.items.map(p => p.slug)).toEqual(['serum-hyalu-b5']);
    expect(result.meta).toEqual({ page: 1, limit: 100, total: 1, totalPages: 1 });
  });

  it('AC-6 & AC-7: lấy chi tiết sản phẩm ACTIVE, ném ProductNotFoundException với DRAFT / 0 SKU active / không tồn tại', async () => {
    const { service } = makeFixture();

    const found = await service.getProductBySlug('serum-hyalu-b5');
    expect(found.slug).toBe('serum-hyalu-b5');
    expect(found.activeSkus().map(s => s.skuCode)).toEqual(['LRP-B5-30ML']);

    await expect(service.getProductBySlug('serum-retinol-b3')).rejects.toThrow(
      ProductNotFoundException,
    );
    await expect(service.getProductBySlug('san-pham-tat-het-sku')).rejects.toThrow(
      ProductNotFoundException,
    );
    await expect(service.getProductBySlug('khong-ton-tai')).rejects.toThrow(
      ProductNotFoundException,
    );
  });
});
