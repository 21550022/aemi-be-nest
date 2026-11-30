import { UserStatus } from '../../../users/domain/enums/user-status.enum.js';
import { UserSuspendedException } from '../../../users/domain/exceptions/user-suspended.exception.js';
import { User } from '../../../users/domain/models/user.model.js';
import type { UserRepository } from '../../../users/application/interfaces/outbound/user-repository.interface.js';
import { UserAccountsService } from '../../../users/application/services/user-accounts.service.js';
import { AuthProvider } from '../../domain/enums/auth-provider.enum.js';
import {
  InvalidCredentialsException,
  InvalidRefreshTokenException,
  RefreshTokenReuseDetectedException,
} from '../../domain/exceptions/auth.exception.js';
import { AuthIdentity } from '../../domain/models/auth-identity.model.js';
import { AuthSession } from '../../domain/models/auth-session.model.js';
import type { AuthIdentityRepository } from '../interfaces/outbound/auth-identity-repository.interface.js';
import type { AuthSessionRepository } from '../interfaces/outbound/auth-session-repository.interface.js';
import type {
  AccessTokenPayload,
  AuthTokenPair,
  TokenProviderPort,
} from '../interfaces/outbound/token-provider.interface.js';
import { SessionService } from './session.service.js';

class InMemoryUserRepository implements UserRepository {
  readonly users = new Map<string, User>();

  async findById(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalized = User.normalizeEmail(email);
    for (const user of this.users.values()) {
      if (user.email === normalized) {
        return user;
      }
    }
    return null;
  }

  async save(user: User): Promise<User> {
    this.users.set(user.id, user);
    return user;
  }
}

class InMemoryAuthIdentityRepository implements AuthIdentityRepository {
  readonly identities: AuthIdentity[] = [];

  async findByProviderAndSubject(
    provider: AuthProvider,
    providerSubject: string,
  ): Promise<AuthIdentity | null> {
    return (
      this.identities.find(
        item => item.provider === provider && item.providerSubject === providerSubject,
      ) ?? null
    );
  }

  async findByUserIdAndProvider(
    userId: string,
    provider: AuthProvider,
  ): Promise<AuthIdentity | null> {
    return (
      this.identities.find(item => item.userId === userId && item.provider === provider) ?? null
    );
  }

  async findByUserId(userId: string): Promise<AuthIdentity[]> {
    return this.identities.filter(item => item.userId === userId);
  }

  async save(identity: AuthIdentity): Promise<AuthIdentity> {
    this.identities.push(identity);
    return identity;
  }
}

class InMemoryAuthSessionRepository implements AuthSessionRepository {
  readonly sessions: AuthSession[] = [];

  async findByRefreshTokenHash(refreshTokenHash: string): Promise<AuthSession | null> {
    return this.sessions.find(item => item.refreshTokenHash === refreshTokenHash) ?? null;
  }

  async save(session: AuthSession): Promise<AuthSession> {
    const index = this.sessions.findIndex(item => item.id === session.id);
    if (index >= 0) {
      this.sessions[index] = session;
    } else {
      this.sessions.push(session);
    }
    return session;
  }

  async revokeFamily(familyId: string, revokedAt: Date = new Date()): Promise<void> {
    for (let i = 0; i < this.sessions.length; i += 1) {
      if (this.sessions[i].familyId === familyId) {
        this.sessions[i] = this.sessions[i].revoke(revokedAt);
      }
    }
  }

  async revokeAllActiveByUserId(
    userId: string,
    exceptSessionId?: string,
    revokedAt: Date = new Date(),
  ): Promise<void> {
    for (let i = 0; i < this.sessions.length; i += 1) {
      const session = this.sessions[i];
      if (session.userId === userId && session.id !== exceptSessionId && !session.isRevoked()) {
        this.sessions[i] = session.revoke(revokedAt);
      }
    }
  }
}

class FakeTokenProvider implements TokenProviderPort {
  private counter = 0;

  async issueTokenPair(payload: AccessTokenPayload): Promise<AuthTokenPair> {
    this.counter += 1;
    return {
      accessToken: `access-${payload.sub}-${this.counter}`,
      refreshToken: `refresh-${payload.sub}-${this.counter}`,
      expiresIn: 900,
    };
  }

  hashRefreshToken(refreshToken: string): string {
    return `sha256:${refreshToken}`;
  }

  getRefreshTokenTtlSeconds(): number {
    return 604800;
  }
}

describe('SessionService', () => {
  let userRepo: InMemoryUserRepository;
  let userAccountsService: UserAccountsService;
  let identityRepo: InMemoryAuthIdentityRepository;
  let sessionRepo: InMemoryAuthSessionRepository;
  let tokenProvider: FakeTokenProvider;
  let service: SessionService;
  let activeUser: User;

  beforeEach(async () => {
    userRepo = new InMemoryUserRepository();
    userAccountsService = new UserAccountsService(userRepo);
    identityRepo = new InMemoryAuthIdentityRepository();
    sessionRepo = new InMemoryAuthSessionRepository();
    tokenProvider = new FakeTokenProvider();
    service = new SessionService(sessionRepo, identityRepo, tokenProvider, userAccountsService);

    activeUser = User.create({
      email: 'session@aemi.vn',
      emailVerified: true,
      displayName: 'Session User',
    });
    await userRepo.save(activeUser);
  });

  describe('refresh', () => {
    it('rotates refresh token, revokes old session, and keeps same familyId', async () => {
      const initialSession = AuthSession.create({
        userId: activeUser.id,
        familyId: 'family-1',
        refreshTokenHash: 'sha256:refresh-initial',
        expiresAt: new Date(Date.now() + 60_000),
      });
      await sessionRepo.save(initialSession);

      const rotated = await service.refresh('refresh-initial');

      expect(rotated.accessToken).toBeTruthy();
      expect(rotated.refreshToken).not.toBe('refresh-initial');
      expect(rotated.user.id).toBe(activeUser.id);

      const oldSession = await sessionRepo.findByRefreshTokenHash('sha256:refresh-initial');
      expect(oldSession?.isRevoked()).toBe(true);

      const newSession = await sessionRepo.findByRefreshTokenHash(`sha256:${rotated.refreshToken}`);
      expect(newSession).not.toBeNull();
      expect(newSession?.familyId).toBe('family-1');
      expect(newSession?.isRevoked()).toBe(false);
    });

    it('revokes entire token family and throws RefreshTokenReuseDetectedException on reuse', async () => {
      const revokedOldSession = AuthSession.create({
        userId: activeUser.id,
        familyId: 'family-reuse',
        refreshTokenHash: 'sha256:refresh-reused',
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: new Date(Date.now() - 5_000),
      });
      const activeDescendantSession = AuthSession.create({
        userId: activeUser.id,
        familyId: 'family-reuse',
        refreshTokenHash: 'sha256:refresh-current',
        expiresAt: new Date(Date.now() + 60_000),
      });
      await sessionRepo.save(revokedOldSession);
      await sessionRepo.save(activeDescendantSession);

      await expect(service.refresh('refresh-reused')).rejects.toThrow(
        RefreshTokenReuseDetectedException,
      );

      const currentAfter = await sessionRepo.findByRefreshTokenHash('sha256:refresh-current');
      expect(currentAfter?.isRevoked()).toBe(true);
    });

    it('throws InvalidRefreshTokenException when token is unknown or expired', async () => {
      await expect(service.refresh('unknown-token')).rejects.toThrow(InvalidRefreshTokenException);

      const expiredSession = AuthSession.create({
        userId: activeUser.id,
        familyId: 'family-expired',
        refreshTokenHash: 'sha256:refresh-expired',
        expiresAt: new Date(Date.now() - 1_000),
      });
      await sessionRepo.save(expiredSession);

      await expect(service.refresh('refresh-expired')).rejects.toThrow(
        InvalidRefreshTokenException,
      );
    });

    it('throws UserSuspendedException when user is suspended', async () => {
      const suspendedUser = User.create({
        email: 'suspended@aemi.vn',
        emailVerified: true,
        displayName: 'Suspended',
        status: UserStatus.SUSPENDED,
      });
      await userRepo.save(suspendedUser);
      await sessionRepo.save(
        AuthSession.create({
          userId: suspendedUser.id,
          refreshTokenHash: 'sha256:refresh-suspended',
          expiresAt: new Date(Date.now() + 60_000),
        }),
      );

      await expect(service.refresh('refresh-suspended')).rejects.toThrow(UserSuspendedException);
    });
  });

  describe('logout', () => {
    it('revokes an active session and is idempotent for unknown or already revoked tokens', async () => {
      await sessionRepo.save(
        AuthSession.create({
          userId: activeUser.id,
          refreshTokenHash: 'sha256:refresh-logout',
          expiresAt: new Date(Date.now() + 60_000),
        }),
      );

      await service.logout('refresh-logout');
      const afterLogout = await sessionRepo.findByRefreshTokenHash('sha256:refresh-logout');
      expect(afterLogout?.isRevoked()).toBe(true);

      await expect(service.logout('refresh-logout')).resolves.toBeUndefined();
      await expect(service.logout('non-existent')).resolves.toBeUndefined();
    });
  });

  describe('getCurrentUser', () => {
    it('returns hasPassword=false when user only has GOOGLE identity', async () => {
      await identityRepo.save(
        AuthIdentity.create({
          userId: activeUser.id,
          provider: AuthProvider.GOOGLE,
          providerSubject: 'google-sub',
        }),
      );

      const profile = await service.getCurrentUser(activeUser.id);
      expect(profile).toEqual({
        id: activeUser.id,
        email: activeUser.email,
        emailVerified: activeUser.emailVerified,
        displayName: activeUser.displayName,
        avatarUrl: activeUser.avatarUrl,
        status: activeUser.status,
        hasPassword: false,
      });
    });

    it('returns hasPassword=true when user has a PASSWORD identity', async () => {
      await identityRepo.save(
        AuthIdentity.create({
          userId: activeUser.id,
          provider: AuthProvider.PASSWORD,
          providerSubject: activeUser.email,
          secretHash: 'scrypt-hash',
        }),
      );

      const profile = await service.getCurrentUser(activeUser.id);
      expect(profile.hasPassword).toBe(true);
    });

    it('throws InvalidCredentialsException when user does not exist', async () => {
      await expect(service.getCurrentUser('missing-user-id')).rejects.toThrow(
        InvalidCredentialsException,
      );
    });
  });
});
