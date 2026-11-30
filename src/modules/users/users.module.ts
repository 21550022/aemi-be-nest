import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { USERS_USE_CASE } from './application/interfaces/inbound/users.interface.js';
import { USER_REPOSITORY } from './application/interfaces/outbound/user-repository.interface.js';
import { UsersService } from './application/services/users.service.js';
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
      provide: USERS_USE_CASE,
      useClass: UsersService,
    },
  ],
  exports: [USERS_USE_CASE],
})
export class UsersModule {}
