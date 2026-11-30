import { UserStatus } from '../../../users/domain/enums/user-status.enum.js';
import { UserSuspendedException } from '../../../users/domain/exceptions/user-suspended.exception.js';
import { User } from '../../../users/domain/models/user.model.js';
import type { UserRepository } from '../../../users/application/interfaces/outbound/user-repository.interface.js';
import { UserAccountsService } from '../../../users/application/services/user-accounts.service.js';
import { AuthProvider } from '../../domain/enums/auth-provider.enum.js';
import {
  CurrentPasswordRequiredException,
  InvalidCredentialsException,
} from '../../domain/exceptions/auth.exception.js';
import { AuthIdentity } from '../../domain/models/auth-identity.model.js';
import { AuthSession } from '../../domain/models/auth-session.model.js';
import type { AuthIdentityRepository } from '../interfaces/outbound/auth-identity-repository.interface.js';
import type { AuthSessionRepository } from '../interfaces/outbound/auth-session-repository.interface.js';
import type { PasswordHasherPort } from '../interfaces/outbound/password-hasher.interface.js';
import { PasswordManagementService } from './password-management.service.js';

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

class FakePasswordHasher implements PasswordHasherPort {
  async hash(plainPassword: string): Promise<string> {
    return `hashed:${plainPassword}`;
  }

  async verify(plainPassword: string, hash: string): Promise<boolean> {
    return hash === `hashed:${plainPassword}`;
  }
}

describe('PasswordManagementService', () => {
  let userRepo: InMemoryUserRepository;
  let userAccountsService: UserAccountsService;
  let identityRepo: InMemoryAuthIdentityRepository;
  let sessionRepo: InMemoryAuthSessionRepository;
  let passwordHasher: FakePasswordHasher;
  let service: PasswordManagementService;
  let user: User;

  beforeEach(async () => {
    userRepo = new InMemoryUserRepository();
    userAccountsService = new UserAccountsService(userRepo);
    identityRepo = new InMemoryAuthIdentityRepository();
    sessionRepo = new InMemoryAuthSessionRepository();
    passwordHasher = new FakePasswordHasher();
    service = new PasswordManagementService(
      identityRepo,
      sessionRepo,
      passwordHasher,
      userAccountsService,
    );

    user = User.create({
      email: 'pwd@aemi.vn',
      emailVerified: true,
      displayName: 'Password Manager',
    });
    await userRepo.save(user);
  });

  it('creates PASSWORD identity without currentPassword when user has only GOOGLE identity', async () => {
    await identityRepo.save(
      AuthIdentity.create({
        userId: user.id,
        provider: AuthProvider.GOOGLE,
        providerSubject: 'google-sub',
      }),
    );
    const activeSession = AuthSession.create({
      userId: user.id,
      refreshTokenHash: 'sha256:keep-me',
      expiresAt: new Date(Date.now() + 60_000),
    });
    await sessionRepo.save(activeSession);

    await service.setOrChangePassword(user.id, { newPassword: 'NewStrongPassword123' });

    const passwordIdentity = await identityRepo.findByUserIdAndProvider(
      user.id,
      AuthProvider.PASSWORD,
    );
    expect(passwordIdentity).not.toBeNull();
    expect(passwordIdentity?.providerSubject).toBe('pwd@aemi.vn');
    expect(passwordIdentity?.secretHash).toBe('hashed:NewStrongPassword123');

    const sessionAfter = await sessionRepo.findByRefreshTokenHash('sha256:keep-me');
    expect(sessionAfter?.isRevoked()).toBe(false);
  });

  it('throws CurrentPasswordRequiredException when PASSWORD identity exists and currentPassword is omitted', async () => {
    await identityRepo.save(
      AuthIdentity.create({
        userId: user.id,
        provider: AuthProvider.PASSWORD,
        providerSubject: user.email,
        secretHash: 'hashed:OldPassword123',
      }),
    );

    await expect(
      service.setOrChangePassword(user.id, { newPassword: 'NewPassword123' }),
    ).rejects.toThrow(CurrentPasswordRequiredException);
  });

  it('throws InvalidCredentialsException when currentPassword is incorrect', async () => {
    await identityRepo.save(
      AuthIdentity.create({
        userId: user.id,
        provider: AuthProvider.PASSWORD,
        providerSubject: user.email,
        secretHash: 'hashed:OldPassword123',
      }),
    );

    await expect(
      service.setOrChangePassword(user.id, {
        currentPassword: 'WrongPassword',
        newPassword: 'NewPassword123',
      }),
    ).rejects.toThrow(InvalidCredentialsException);
  });

  it('updates secretHash and revokes other active sessions when changing password with valid currentPassword', async () => {
    await identityRepo.save(
      AuthIdentity.create({
        userId: user.id,
        provider: AuthProvider.PASSWORD,
        providerSubject: user.email,
        secretHash: 'hashed:OldPassword123',
      }),
    );
    const currentSession = AuthSession.create({
      userId: user.id,
      refreshTokenHash: 'sha256:current',
      expiresAt: new Date(Date.now() + 60_000),
    });
    const otherSession = AuthSession.create({
      userId: user.id,
      refreshTokenHash: 'sha256:other',
      expiresAt: new Date(Date.now() + 60_000),
    });
    await sessionRepo.save(currentSession);
    await sessionRepo.save(otherSession);

    await service.setOrChangePassword(user.id, {
      currentPassword: 'OldPassword123',
      newPassword: 'BrandNewPassword123',
      currentSessionId: currentSession.id,
    });

    const updatedIdentity = await identityRepo.findByUserIdAndProvider(
      user.id,
      AuthProvider.PASSWORD,
    );
    expect(updatedIdentity?.secretHash).toBe('hashed:BrandNewPassword123');

    const currentAfter = await sessionRepo.findByRefreshTokenHash('sha256:current');
    const otherAfter = await sessionRepo.findByRefreshTokenHash('sha256:other');
    expect(currentAfter?.isRevoked()).toBe(false);
    expect(otherAfter?.isRevoked()).toBe(true);
  });

  it('throws UserSuspendedException when user is suspended', async () => {
    const suspended = User.create({
      email: 'suspended@aemi.vn',
      emailVerified: true,
      displayName: 'Suspended',
      status: UserStatus.SUSPENDED,
    });
    await userRepo.save(suspended);

    await expect(
      service.setOrChangePassword(suspended.id, { newPassword: 'NewPassword123' }),
    ).rejects.toThrow(UserSuspendedException);
  });
});
