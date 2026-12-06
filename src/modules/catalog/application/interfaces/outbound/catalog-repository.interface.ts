import type { Brand } from '../../../domain/models/brand.model.js';
import type { Category } from '../../../domain/models/category.model.js';
import type { Product } from '../../../domain/models/product.model.js';

export const CATALOG_REPOSITORY = Symbol('CATALOG_REPOSITORY');

export interface FindShopfrontProductsQuery {
  page: number;
  limit: number;
  categorySlug?: string;
  categoryId?: string;
  brandSlug?: string;
  brandId?: string;
  q?: string;
}

export interface FindShopfrontProductsResult {
  items: readonly Product[];
  total: number;
}

export interface CatalogRepository {
  findActiveCategories(): Promise<readonly Category[]>;
  findActiveBrands(): Promise<readonly Brand[]>;
  findShopfrontProducts(query: FindShopfrontProductsQuery): Promise<FindShopfrontProductsResult>;
  findShopfrontProductBySlug(slug: string): Promise<Product | null>;
}
