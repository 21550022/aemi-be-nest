import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { USER_REPOSITORY } from './application/interfaces/user-repository.interface.js';
import { UserAccountsService } from './application/services/user-accounts.service.js';
import { UserEntity } from './infrastructure/persistence/entities/user.entity.js';
import { UserMapper } from './infrastructure/persistence/mappers/user.mapper.js';
import { TypeOrmUsersRepository } from './infrastructure/persistence/repositories/typeorm-users.repository.js';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity])],
  providers: [
    UserAccountsService,
    UserMapper,
    {
      provide: USER_REPOSITORY,
      useClass: TypeOrmUsersRepository,
    },
  ],
  exports: [UserAccountsService],
})
export class UsersModule {}
