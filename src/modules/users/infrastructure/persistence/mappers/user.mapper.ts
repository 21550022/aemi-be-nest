import { Injectable } from '@nestjs/common';
import { User } from '../../../domain/models/user.model.js';
import { UserEntity } from '../entities/user.entity.js';

@Injectable()
export class UserMapper {
  toDomain(entity: UserEntity): User {
    return User.reconstitute({
      id: entity.id,
      email: entity.email,
      emailVerified: entity.emailVerified,
      displayName: entity.displayName,
      avatarUrl: entity.avatarUrl,
      status: entity.status,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  toPersistence(domain: User): UserEntity {
    const entity = new UserEntity();
    entity.id = domain.id;
    entity.email = domain.email;
    entity.emailVerified = domain.emailVerified;
    entity.displayName = domain.displayName;
    entity.avatarUrl = domain.avatarUrl;
    entity.status = domain.status;
    entity.createdAt = domain.createdAt;
    entity.updatedAt = domain.updatedAt;
    return entity;
  }
}
