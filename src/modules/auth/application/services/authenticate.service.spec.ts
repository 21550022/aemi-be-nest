import { UserStatus } from '../../../users/domain/enums/user-status.enum.js';
import { UserSuspendedException } from '../../../users/domain/exceptions/user-suspended.exception.js';
import { User } from '../../../users/domain/models/user.model.js';
import type { UserRepository } from '../../../users/application/interfaces/outbound/user-repository.interface.js';
import { UserAccountsService } from '../../../users/application/services/user-accounts.service.js';
import { AuthProvider } from '../../domain/enums/auth-provider.enum.js';
import {
  InvalidCredentialsException,
  UnsupportedAuthProviderException,
  UnverifiedProviderEmailException,
} from '../../domain/exceptions/auth.exception.js';
import { AuthIdentity } from '../../domain/models/auth-identity.model.js';
import type { AuthSession } from '../../domain/models/auth-session.model.js';
import type { AuthIdentityRepository } from '../interfaces/outbound/auth-identity-repository.interface.js';
import type { AuthSessionRepository } from '../interfaces/outbound/auth-session-repository.interface.js';
import type {
  AuthCredentials,
  AuthStrategy,
  VerifiedIdentity,
} from '../interfaces/outbound/auth-strategy.interface.js';
import type {
  AccessTokenPayload,
  AuthTokenPair,
  TokenProviderPort,
} from '../interfaces/outbound/token-provider.interface.js';
import { AuthStrategyRegistry } from './auth-strategy.registry.js';
import { AuthenticateService } from './authenticate.service.js';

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
    const index = this.identities.findIndex(item => item.id === identity.id);
    if (index >= 0) {
      this.identities[index] = identity;
    } else {
      this.identities.push(identity);
    }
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

describe('AuthenticateService', () => {
  let userRepo: InMemoryUserRepository;
  let userAccountsService: UserAccountsService;
  let identityRepo: InMemoryAuthIdentityRepository;
  let sessionRepo: InMemoryAuthSessionRepository;
  let tokenProvider: FakeTokenProvider;
  let googleHandler: (credentials: AuthCredentials) => Promise<VerifiedIdentity>;
  let passwordHandler: (credentials: AuthCredentials) => Promise<VerifiedIdentity>;
  let service: AuthenticateService;

  beforeEach(() => {
    userRepo = new InMemoryUserRepository();
    userAccountsService = new UserAccountsService(userRepo);
    identityRepo = new InMemoryAuthIdentityRepository();
    sessionRepo = new InMemoryAuthSessionRepository();
    tokenProvider = new FakeTokenProvider();

    googleHandler = async () => ({
      provider: AuthProvider.GOOGLE,
      providerSubject: 'google-sub-123',
      email: 'Buyer@Aemi.vn',
      emailVerified: true,
      displayName: 'Aemi Buyer',
      avatarUrl: 'https://example.com/avatar.png',
    });

    passwordHandler = async () => ({
      provider: AuthProvider.PASSWORD,
      providerSubject: 'buyer@aemi.vn',
      email: 'buyer@aemi.vn',
      emailVerified: true,
      displayName: 'Aemi Buyer',
    });

    const googleStrategy: AuthStrategy = {
      provider: AuthProvider.GOOGLE,
      authenticate: credentials => googleHandler(credentials),
    };
    const passwordStrategy: AuthStrategy = {
      provider: AuthProvider.PASSWORD,
      authenticate: credentials => passwordHandler(credentials),
    };

    const registry = new AuthStrategyRegistry([googleStrategy, passwordStrategy]);
    service = new AuthenticateService(
      registry,
      identityRepo,
      sessionRepo,
      tokenProvider,
      userAccountsService,
    );
  });

  it('auto-creates user, GOOGLE identity, and AuthSession on first-time Google login', async () => {
    const result = await service.authenticate(AuthProvider.GOOGLE, { idToken: 'valid-google-jwt' });

    expect(result.accessToken).toBeTruthy();
    expect(result.refreshToken).toBeTruthy();
    expect(result.expiresIn).toBe(900);
    expect(result.user.email).toBe('buyer@aemi.vn');
    expect(result.user.displayName).toBe('Aemi Buyer');

    expect(userRepo.users.size).toBe(1);
    expect(identityRepo.identities).toHaveLength(1);
    expect(identityRepo.identities[0].provider).toBe(AuthProvider.GOOGLE);
    expect(identityRepo.identities[0].providerSubject).toBe('google-sub-123');
    expect(identityRepo.identities[0].secretHash).toBeNull();

    expect(sessionRepo.sessions).toHaveLength(1);
    expect(sessionRepo.sessions[0].refreshTokenHash).toBe(`sha256:${result.refreshToken}`);
  });

  it('logs in existing user without creating duplicate user or identity on repeat Google login', async () => {
    const first = await service.authenticate(AuthProvider.GOOGLE, { idToken: 'valid-google-jwt' });
    const second = await service.authenticate(AuthProvider.GOOGLE, { idToken: 'valid-google-jwt' });

    expect(second.user.id).toBe(first.user.id);
    expect(userRepo.users.size).toBe(1);
    expect(identityRepo.identities).toHaveLength(1);
    expect(sessionRepo.sessions).toHaveLength(2);
  });

  it('auto-links GOOGLE identity to existing user when email matches and emailVerified is true', async () => {
    const existingUser = User.create({
      email: 'buyer@aemi.vn',
      emailVerified: true,
      displayName: 'Existing Buyer',
    });
    await userRepo.save(existingUser);

    const result = await service.authenticate(AuthProvider.GOOGLE, { idToken: 'valid-google-jwt' });

    expect(result.user.id).toBe(existingUser.id);
    expect(userRepo.users.size).toBe(1);
    expect(identityRepo.identities).toHaveLength(1);
    expect(identityRepo.identities[0].userId).toBe(existingUser.id);
    expect(identityRepo.identities[0].provider).toBe(AuthProvider.GOOGLE);
  });

  it('throws UnverifiedProviderEmailException when emailVerified is false for new identity', async () => {
    googleHandler = async () => ({
      provider: AuthProvider.GOOGLE,
      providerSubject: 'google-sub-unverified',
      email: 'unverified@aemi.vn',
      emailVerified: false,
      displayName: 'Unverified User',
    });

    await expect(
      service.authenticate(AuthProvider.GOOGLE, { idToken: 'unverified-jwt' }),
    ).rejects.toThrow(UnverifiedProviderEmailException);

    expect(userRepo.users.size).toBe(0);
    expect(identityRepo.identities).toHaveLength(0);
    expect(sessionRepo.sessions).toHaveLength(0);
  });

  it('authenticates existing PASSWORD identity and creates a new AuthSession', async () => {
    const existingUser = User.create({
      email: 'buyer@aemi.vn',
      emailVerified: true,
      displayName: 'Password User',
    });
    await userRepo.save(existingUser);
    await identityRepo.save(
      AuthIdentity.create({
        userId: existingUser.id,
        provider: AuthProvider.PASSWORD,
        providerSubject: 'buyer@aemi.vn',
        secretHash: 'scrypt-hash',
      }),
    );

    const result = await service.authenticate(AuthProvider.PASSWORD, {
      email: 'buyer@aemi.vn',
      password: 'SecretPassword123',
    });

    expect(result.user.id).toBe(existingUser.id);
    expect(sessionRepo.sessions).toHaveLength(1);
  });

  it('propagates InvalidCredentialsException from strategy without creating session', async () => {
    passwordHandler = async () => {
      throw new InvalidCredentialsException('Invalid email or password');
    };

    await expect(
      service.authenticate(AuthProvider.PASSWORD, {
        email: 'buyer@aemi.vn',
        password: 'wrong',
      }),
    ).rejects.toThrow(InvalidCredentialsException);

    expect(sessionRepo.sessions).toHaveLength(0);
  });

  it('throws UserSuspendedException and creates no session when user is SUSPENDED', async () => {
    const suspendedUser = User.create({
      email: 'suspended@aemi.vn',
      emailVerified: true,
      displayName: 'Suspended User',
      status: UserStatus.SUSPENDED,
    });
    await userRepo.save(suspendedUser);
    await identityRepo.save(
      AuthIdentity.create({
        userId: suspendedUser.id,
        provider: AuthProvider.GOOGLE,
        providerSubject: 'google-sub-suspended',
      }),
    );

    googleHandler = async () => ({
      provider: AuthProvider.GOOGLE,
      providerSubject: 'google-sub-suspended',
      email: 'suspended@aemi.vn',
      emailVerified: true,
      displayName: 'Suspended User',
    });

    await expect(
      service.authenticate(AuthProvider.GOOGLE, { idToken: 'suspended-jwt' }),
    ).rejects.toThrow(UserSuspendedException);

    expect(sessionRepo.sessions).toHaveLength(0);
  });

  it('throws UnsupportedAuthProviderException for unregistered provider', async () => {
    const registryWithGoogleOnly = new AuthStrategyRegistry([
      {
        provider: AuthProvider.GOOGLE,
        authenticate: credentials => googleHandler(credentials),
      },
    ]);
    const limitedService = new AuthenticateService(
      registryWithGoogleOnly,
      identityRepo,
      sessionRepo,
      tokenProvider,
      userAccountsService,
    );

    await expect(
      limitedService.authenticate(AuthProvider.PASSWORD, { email: 'a@b.vn', password: '123' }),
    ).rejects.toThrow(UnsupportedAuthProviderException);
  });
});
