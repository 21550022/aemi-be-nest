import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ADDRESSES_REPOSITORY } from './application/interfaces/outbound/addresses-repository.interface.js';
import { AddressesService } from './application/services/addresses.service.js';
import { AddressEntity } from './infrastructure/persistence/entities/address.entity.js';
import { TypeormAddressesRepository } from './infrastructure/persistence/repositories/typeorm-addresses.repository.js';
import { AddressesController } from './presentation/http/shopfront/addresses.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([AddressEntity])],
  controllers: [AddressesController],
  providers: [
    {
      provide: ADDRESSES_REPOSITORY,
      useClass: TypeormAddressesRepository,
    },
    AddressesService,
  ],
  exports: [AddressesService],
})
export class AddressesModule {}
