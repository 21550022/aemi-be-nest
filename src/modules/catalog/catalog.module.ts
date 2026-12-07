import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CATALOG_QUERY_USE_CASE } from './application/interfaces/inbound/catalog-query.interface.js';
import { CATALOG_SKU_LOOKUP } from './application/interfaces/inbound/catalog-sku-lookup.interface.js';
import { CATALOG_REPOSITORY } from './application/interfaces/outbound/catalog-repository.interface.js';
import { CatalogQueryService } from './application/services/catalog-query.service.js';
import { BrandEntity } from './infrastructure/persistence/entities/brand.entity.js';
import { CategoryEntity } from './infrastructure/persistence/entities/category.entity.js';
import { ProductSkuEntity } from './infrastructure/persistence/entities/product-sku.entity.js';
import { ProductEntity } from './infrastructure/persistence/entities/product.entity.js';
import { TypeormCatalogSkuLookupRepository } from './infrastructure/persistence/repositories/typeorm-catalog-sku-lookup.repository.js';
import { TypeormCatalogRepository } from './infrastructure/persistence/repositories/typeorm-catalog.repository.js';
import { BrandsController } from './presentation/http/shopfront/brands.controller.js';
import { CategoriesController } from './presentation/http/shopfront/categories.controller.js';
import { ProductsController } from './presentation/http/shopfront/products.controller.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([CategoryEntity, BrandEntity, ProductEntity, ProductSkuEntity]),
  ],
  controllers: [CategoriesController, BrandsController, ProductsController],
  providers: [
    {
      provide: CATALOG_REPOSITORY,
      useClass: TypeormCatalogRepository,
    },
    {
      provide: CATALOG_QUERY_USE_CASE,
      useClass: CatalogQueryService,
    },
    {
      provide: CATALOG_SKU_LOOKUP,
      useClass: TypeormCatalogSkuLookupRepository,
    },
  ],
  exports: [CATALOG_QUERY_USE_CASE, CATALOG_REPOSITORY, CATALOG_SKU_LOOKUP],
})
export class CatalogModule {}
