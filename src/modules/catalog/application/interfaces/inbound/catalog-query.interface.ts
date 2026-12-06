import type { Brand } from '../../../domain/models/brand.model.js';
import type { Category } from '../../../domain/models/category.model.js';
import type { Product } from '../../../domain/models/product.model.js';

export const CATALOG_QUERY_USE_CASE = Symbol('CATALOG_QUERY_USE_CASE');

export interface ListProductsInput {
  page?: number;
  limit?: number;
  categorySlug?: string;
  categoryId?: string;
  brandSlug?: string;
  brandId?: string;
  q?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedProductsResult {
  items: readonly Product[];
  meta: PaginationMeta;
}

export interface CatalogQueryUseCase {
  listCategories(): Promise<readonly Category[]>;
  listBrands(): Promise<readonly Brand[]>;
  listProducts(input: ListProductsInput): Promise<PaginatedProductsResult>;
  getProductBySlug(slug: string): Promise<Product>;
}
