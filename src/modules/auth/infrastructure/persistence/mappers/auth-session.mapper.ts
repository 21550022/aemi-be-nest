import { Injectable } from '@nestjs/common';
import { AuthSession } from '../../../domain/models/auth-session.model.js';
import { AuthSessionEntity } from '../entities/auth-session.entity.js';

@Injectable()
export class AuthSessionMapper {
  toDomain(entity: AuthSessionEntity): AuthSession {
    return AuthSession.reconstitute({
      id: entity.id,
      userId: entity.userId,
      familyId: entity.familyId,
      refreshTokenHash: entity.refreshTokenHash,
      expiresAt: entity.expiresAt,
      revokedAt: entity.revokedAt,
      createdAt: entity.createdAt,
    });
  }

  toPersistence(domain: AuthSession): AuthSessionEntity {
    const entity = new AuthSessionEntity();
    entity.id = domain.id;
    entity.userId = domain.userId;
    entity.familyId = domain.familyId;
    entity.refreshTokenHash = domain.refreshTokenHash;
    entity.expiresAt = domain.expiresAt;
    entity.revokedAt = domain.revokedAt;
    entity.createdAt = domain.createdAt;
    return entity;
  }
}
