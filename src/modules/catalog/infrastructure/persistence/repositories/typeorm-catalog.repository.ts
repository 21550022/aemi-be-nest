import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import type {
  CatalogRepository,
  FindShopfrontProductsQuery,
  FindShopfrontProductsResult,
} from '../../../application/interfaces/outbound/catalog-repository.interface.js';
import { ProductStatus } from '../../../domain/enums/product-status.enum.js';
import type { Brand } from '../../../domain/models/brand.model.js';
import type { Category } from '../../../domain/models/category.model.js';
import type { Product } from '../../../domain/models/product.model.js';
import { BrandEntity } from '../entities/brand.entity.js';
import { CategoryEntity } from '../entities/category.entity.js';
import { ProductEntity } from '../entities/product.entity.js';
import { CatalogMapper } from '../mappers/catalog.mapper.js';

@Injectable()
export class TypeormCatalogRepository implements CatalogRepository {
  constructor(
    @InjectRepository(CategoryEntity)
    private readonly categoryRepo: Repository<CategoryEntity>,
    @InjectRepository(BrandEntity)
    private readonly brandRepo: Repository<BrandEntity>,
    @InjectRepository(ProductEntity)
    private readonly productRepo: Repository<ProductEntity>,
  ) {}

  async findActiveCategories(): Promise<readonly Category[]> {
    const entities = await this.categoryRepo.find({
      where: { isActive: true },
      order: { sortOrder: 'ASC', name: 'ASC' },
    });
    return entities.map(entity => CatalogMapper.toCategoryDomain(entity));
  }

  async findActiveBrands(): Promise<readonly Brand[]> {
    const entities = await this.brandRepo.find({
      where: { isActive: true },
      order: { name: 'ASC' },
    });
    return entities.map(entity => CatalogMapper.toBrandDomain(entity));
  }

  async findShopfrontProducts(
    query: FindShopfrontProductsQuery,
  ): Promise<FindShopfrontProductsResult> {
    const qb = this.productRepo
      .createQueryBuilder('product')
      .innerJoinAndSelect('product.category', 'category', 'category.isActive = true')
      .innerJoinAndSelect('product.brand', 'brand', 'brand.isActive = true')
      .innerJoinAndSelect('product.skus', 'sku', 'sku.isActive = true')
      .where('product.status = :status', { status: ProductStatus.ACTIVE });

    if (query.categorySlug || query.categoryId) {
      const categoryIds = await this.resolveCategoryFilterIds(query.categoryId, query.categorySlug);
      if (categoryIds.length === 0) {
        return { items: [], total: 0 };
      }
      qb.andWhere('product.categoryId IN (:...categoryIds)', { categoryIds });
    }

    if (query.brandId) {
      qb.andWhere('product.brandId = :brandId', { brandId: query.brandId });
    }

    if (query.brandSlug) {
      qb.andWhere('brand.slug = :brandSlug', { brandSlug: query.brandSlug });
    }

    if (query.q) {
      const searchPattern = `%${query.q}%`;
      qb.andWhere(
        new Brackets(subQb => {
          subQb.where('product.name ILIKE :searchPattern', { searchPattern }).orWhere(
            `EXISTS (
                SELECT 1 FROM product_skus s
                WHERE s.product_id = product.id
                  AND s.deleted_at IS NULL
                  AND s.is_active = true
                  AND s.sku_code ILIKE :searchPattern
              )`,
            { searchPattern },
          );
        }),
      );
    }

    qb.orderBy('product.createdAt', 'DESC')
      .addOrderBy('product.name', 'ASC')
      .addOrderBy('sku.price', 'ASC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit);

    const [entities, total] = await qb.getManyAndCount();
    return {
      items: entities.map(entity => CatalogMapper.toProductDomain(entity)),
      total,
    };
  }

  async findShopfrontProductBySlug(slug: string): Promise<Product | null> {
    const entity = await this.productRepo
      .createQueryBuilder('product')
      .innerJoinAndSelect('product.category', 'category', 'category.isActive = true')
      .innerJoinAndSelect('product.brand', 'brand', 'brand.isActive = true')
      .leftJoinAndSelect('product.skus', 'sku', 'sku.isActive = true')
      .where('product.slug = :slug', { slug })
      .orderBy('sku.price', 'ASC')
      .getOne();

    return entity ? CatalogMapper.toProductDomain(entity) : null;
  }

  private async resolveCategoryFilterIds(
    categoryId?: string,
    categorySlug?: string,
  ): Promise<string[]> {
    const target = await this.categoryRepo.findOne({
      where: categoryId
        ? { id: categoryId, isActive: true }
        : { slug: categorySlug, isActive: true },
    });

    if (!target) {
      return [];
    }

    const children = await this.categoryRepo.find({
      where: { parentId: target.id, isActive: true },
      select: { id: true },
    });

    return [target.id, ...children.map(child => child.id)];
  }
}
