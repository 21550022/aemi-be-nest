import type { AuthSession } from '../../../domain/models/auth-session.model.js';

export const AUTH_SESSION_REPOSITORY = Symbol('AUTH_SESSION_REPOSITORY');

export interface AuthSessionRepository {
  findByRefreshTokenHash(refreshTokenHash: string): Promise<AuthSession | null>;
  save(session: AuthSession): Promise<AuthSession>;
  revokeFamily(familyId: string, revokedAt?: Date): Promise<void>;
  revokeAllActiveByUserId(
    userId: string,
    exceptSessionId?: string,
    revokedAt?: Date,
  ): Promise<void>;
}
