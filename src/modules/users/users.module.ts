import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { USER_ACCOUNTS_USE_CASE } from './application/interfaces/inbound/user-accounts.interface.js';
import { USER_REPOSITORY } from './application/interfaces/outbound/user-repository.interface.js';
import { UserAccountsService } from './application/services/user-accounts.service.js';
import { UserEntity } from './infrastructure/persistence/entities/user.entity.js';
import { UserMapper } from './infrastructure/persistence/mappers/user.mapper.js';
import { TypeOrmUsersRepository } from './infrastructure/persistence/repositories/typeorm-users.repository.js';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity])],
  providers: [
    UserMapper,
    {
      provide: USER_REPOSITORY,
      useClass: TypeOrmUsersRepository,
    },
    {
      provide: USER_ACCOUNTS_USE_CASE,
      useClass: UserAccountsService,
    },
  ],
  exports: [USER_ACCOUNTS_USE_CASE],
})
export class UsersModule {}
