import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogModule } from '../catalog/catalog.module.js';
import { CARTS_USE_CASE } from './application/interfaces/inbound/carts.interface.js';
import { CARTS_REPOSITORY } from './application/interfaces/outbound/carts-repository.interface.js';
import { SKU_LOOKUP_PORT } from './application/interfaces/outbound/sku-lookup.interface.js';
import { CartsService } from './application/services/carts.service.js';
import { CatalogModuleSkuLookupAdapter } from './infrastructure/adapters/catalog-sku-lookup.adapter.js';
import { CartItemEntity } from './infrastructure/persistence/entities/cart-item.entity.js';
import { CartEntity } from './infrastructure/persistence/entities/cart.entity.js';
import { TypeormCartsRepository } from './infrastructure/persistence/repositories/typeorm-carts.repository.js';
import { CartController } from './presentation/http/shopfront/cart.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([CartEntity, CartItemEntity]), CatalogModule],
  controllers: [CartController],
  providers: [
    {
      provide: CARTS_REPOSITORY,
      useClass: TypeormCartsRepository,
    },
    {
      provide: SKU_LOOKUP_PORT,
      useClass: CatalogModuleSkuLookupAdapter,
    },
    {
      provide: CARTS_USE_CASE,
      useClass: CartsService,
    },
  ],
  exports: [CARTS_USE_CASE, CARTS_REPOSITORY],
})
export class CartsModule {}
