import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ORDERS_USE_CASE } from './application/interfaces/inbound/orders.interface.js';
import { ORDERS_REPOSITORY } from './application/interfaces/outbound/orders-repository.interface.js';
import { OrdersService } from './application/services/orders.service.js';
import { OrderItemEntity } from './infrastructure/persistence/entities/order-item.entity.js';
import { OrderEntity } from './infrastructure/persistence/entities/order.entity.js';
import { TypeormOrdersRepository } from './infrastructure/persistence/repositories/typeorm-orders.repository.js';
import { OrdersController } from './presentation/http/shopfront/orders.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([OrderEntity, OrderItemEntity])],
  controllers: [OrdersController],
  providers: [
    {
      provide: ORDERS_REPOSITORY,
      useClass: TypeormOrdersRepository,
    },
    {
      provide: ORDERS_USE_CASE,
      useClass: OrdersService,
    },
  ],
  exports: [ORDERS_USE_CASE],
})
export class OrdersModule {}
