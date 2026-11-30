import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, type Repository } from 'typeorm';
import type { AuthSessionRepository } from '../../../application/interfaces/outbound/auth-session-repository.interface.js';
import type { AuthSession } from '../../../domain/models/auth-session.model.js';
import { AuthSessionEntity } from '../entities/auth-session.entity.js';
import { AuthSessionMapper } from '../mappers/auth-session.mapper.js';

@Injectable()
export class TypeOrmAuthSessionsRepository implements AuthSessionRepository {
  constructor(
    @InjectRepository(AuthSessionEntity)
    private readonly repository: Repository<AuthSessionEntity>,
    private readonly mapper: AuthSessionMapper,
  ) {}

  async findByRefreshTokenHash(refreshTokenHash: string): Promise<AuthSession | null> {
    const entity = await this.repository.findOne({ where: { refreshTokenHash } });
    return entity ? this.mapper.toDomain(entity) : null;
  }

  async save(session: AuthSession): Promise<AuthSession> {
    const entity = this.mapper.toPersistence(session);
    const saved = await this.repository.save(entity);
    return this.mapper.toDomain(saved);
  }

  async revokeFamily(familyId: string, revokedAt: Date = new Date()): Promise<void> {
    await this.repository.update({ familyId, revokedAt: IsNull() }, { revokedAt });
  }

  async revokeAllActiveByUserId(
    userId: string,
    exceptSessionId?: string,
    revokedAt: Date = new Date(),
  ): Promise<void> {
    if (exceptSessionId) {
      await this.repository.update(
        { userId, revokedAt: IsNull(), id: Not(exceptSessionId) },
        { revokedAt },
      );
      return;
    }

    await this.repository.update({ userId, revokedAt: IsNull() }, { revokedAt });
  }
}
