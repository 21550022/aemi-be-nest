import { Injectable } from '@nestjs/common';
import { AuthIdentity } from '../../../domain/models/auth-identity.model.js';
import { AuthIdentityEntity } from '../entities/auth-identity.entity.js';

@Injectable()
export class AuthIdentityMapper {
  toDomain(entity: AuthIdentityEntity): AuthIdentity {
    return AuthIdentity.reconstitute({
      id: entity.id,
      userId: entity.userId,
      provider: entity.provider,
      providerSubject: entity.providerSubject,
      secretHash: entity.secretHash,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  toPersistence(domain: AuthIdentity): AuthIdentityEntity {
    const entity = new AuthIdentityEntity();
    entity.id = domain.id;
    entity.userId = domain.userId;
    entity.provider = domain.provider;
    entity.providerSubject = domain.providerSubject;
    entity.secretHash = domain.secretHash;
    entity.createdAt = domain.createdAt;
    entity.updatedAt = domain.updatedAt;
    return entity;
  }
}
