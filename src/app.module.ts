import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { CoreModule } from './core/core.module.js';
import { AddressesModule } from './modules/addresses/addresses.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CartsModule } from './modules/carts/carts.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { OrdersModule } from './modules/orders/orders.module.js';
import { UsersModule } from './modules/users/users.module.js';

@Module({
  imports: [
    CoreModule,
    UsersModule,
    AuthModule,
    CatalogModule,
    AddressesModule,
    CartsModule,
    OrdersModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
