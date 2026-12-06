import { Inject, Injectable } from '@nestjs/common';
import { ProductNotFoundException } from '../../domain/exceptions/catalog.exception.js';
import type { Brand } from '../../domain/models/brand.model.js';
import type { Category } from '../../domain/models/category.model.js';
import type { Product } from '../../domain/models/product.model.js';
import type {
  CatalogQueryUseCase,
  ListProductsInput,
  PaginatedProductsResult,
} from '../interfaces/inbound/catalog-query.interface.js';
import {
  CATALOG_REPOSITORY,
  type CatalogRepository,
} from '../interfaces/outbound/catalog-repository.interface.js';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

@Injectable()
export class CatalogQueryService implements CatalogQueryUseCase {
  constructor(
    @Inject(CATALOG_REPOSITORY)
    private readonly catalogRepository: CatalogRepository,
  ) {}

  async listCategories(): Promise<readonly Category[]> {
    const activeCategories = await this.catalogRepository.findActiveCategories();
    return this.buildCategoryTree(activeCategories);
  }

  async listBrands(): Promise<readonly Brand[]> {
    return this.catalogRepository.findActiveBrands();
  }

  async listProducts(input: ListProductsInput): Promise<PaginatedProductsResult> {
    const page =
      typeof input.page === 'number' && Number.isInteger(input.page) && input.page >= 1
        ? input.page
        : DEFAULT_PAGE;
    const rawLimit =
      typeof input.limit === 'number' && Number.isInteger(input.limit) && input.limit >= 1
        ? input.limit
        : DEFAULT_LIMIT;
    const limit = Math.min(rawLimit, MAX_LIMIT);
    const trimmedQuery = input.q?.trim();

    const { items, total } = await this.catalogRepository.findShopfrontProducts({
      page,
      limit,
      categorySlug: input.categorySlug?.trim() || undefined,
      categoryId: input.categoryId?.trim() || undefined,
      brandSlug: input.brandSlug?.trim() || undefined,
      brandId: input.brandId?.trim() || undefined,
      q: trimmedQuery ? trimmedQuery : undefined,
    });

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  async getProductBySlug(slug: string): Promise<Product> {
    const normalizedSlug = slug.trim();
    const product = await this.catalogRepository.findShopfrontProductBySlug(normalizedSlug);

    if (!product || !product.isVisibleOnShopfront()) {
      throw new ProductNotFoundException(normalizedSlug);
    }

    return product;
  }

  private buildCategoryTree(categories: readonly Category[]): readonly Category[] {
    const childrenByParentId = new Map<string, Category[]>();

    for (const category of categories) {
      if (category.parentId) {
        const siblings = childrenByParentId.get(category.parentId) ?? [];
        siblings.push(category);
        childrenByParentId.set(category.parentId, siblings);
      }
    }

    const attachChildren = (node: Category): Category => {
      const directChildren = childrenByParentId.get(node.id) ?? [];
      return node.withChildren(directChildren.map(attachChildren));
    };

    const activeIds = new Set(categories.map(category => category.id));
    const roots = categories.filter(
      category => category.parentId === null || !activeIds.has(category.parentId),
    );

    return roots.map(attachChildren);
  }
}
