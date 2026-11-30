import { Inject, Injectable } from '@nestjs/common';
import {
  USERS_USE_CASE,
  type UsersUseCase,
} from '../../../users/application/interfaces/inbound/users.interface.js';
import { AuthProvider } from '../../domain/enums/auth-provider.enum.js';
import {
  InvalidCredentialsException,
  InvalidRefreshTokenException,
  RefreshTokenReuseDetectedException,
} from '../../domain/exceptions/auth.exception.js';
import { AuthSession } from '../../domain/models/auth-session.model.js';
import type { AuthenticateResult } from '../interfaces/inbound/authenticate.interface.js';
import type {
  CurrentUserProfile,
  SessionUseCase,
} from '../interfaces/inbound/session.interface.js';
import {
  AUTH_IDENTITY_REPOSITORY,
  type AuthIdentityRepository,
} from '../interfaces/outbound/auth-identity-repository.interface.js';
import {
  AUTH_SESSION_REPOSITORY,
  type AuthSessionRepository,
} from '../interfaces/outbound/auth-session-repository.interface.js';
import {
  TOKEN_PROVIDER,
  type TokenProviderPort,
} from '../interfaces/outbound/token-provider.interface.js';

@Injectable()
export class SessionService implements SessionUseCase {
  constructor(
    @Inject(AUTH_SESSION_REPOSITORY)
    private readonly authSessionRepository: AuthSessionRepository,
    @Inject(AUTH_IDENTITY_REPOSITORY)
    private readonly authIdentityRepository: AuthIdentityRepository,
    @Inject(TOKEN_PROVIDER)
    private readonly tokenProvider: TokenProviderPort,
    @Inject(USERS_USE_CASE)
    private readonly usersUseCase: UsersUseCase,
  ) {}

  async refresh(refreshToken: string): Promise<AuthenticateResult> {
    const tokenHash = this.tokenProvider.hashRefreshToken(refreshToken);
    const session = await this.authSessionRepository.findByRefreshTokenHash(tokenHash);

    if (!session) {
      throw new InvalidRefreshTokenException();
    }

    if (session.isRevoked()) {
      await this.authSessionRepository.revokeFamily(session.familyId);
      throw new RefreshTokenReuseDetectedException();
    }

    if (session.isExpired()) {
      throw new InvalidRefreshTokenException();
    }

    const user = await this.usersUseCase.findById(session.userId);
    if (!user) {
      throw new InvalidRefreshTokenException();
    }

    user.ensureActive();

    await this.authSessionRepository.save(session.revoke());

    const tokenPair = await this.tokenProvider.issueTokenPair({
      sub: user.id,
      email: user.email,
    });

    const expiresAt = new Date(Date.now() + this.tokenProvider.getRefreshTokenTtlSeconds() * 1000);
    const rotatedSession = AuthSession.create({
      userId: user.id,
      familyId: session.familyId,
      refreshTokenHash: this.tokenProvider.hashRefreshToken(tokenPair.refreshToken),
      expiresAt,
    });
    await this.authSessionRepository.save(rotatedSession);

    return {
      ...tokenPair,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
      },
    };
  }

  async logout(refreshToken: string): Promise<void> {
    const tokenHash = this.tokenProvider.hashRefreshToken(refreshToken);
    const session = await this.authSessionRepository.findByRefreshTokenHash(tokenHash);

    if (!session || session.isRevoked()) {
      return;
    }

    await this.authSessionRepository.save(session.revoke());
  }

  async getCurrentUser(userId: string): Promise<CurrentUserProfile> {
    const user = await this.usersUseCase.findById(userId);
    if (!user) {
      throw new InvalidCredentialsException();
    }

    user.ensureActive();

    const passwordIdentity = await this.authIdentityRepository.findByUserIdAndProvider(
      user.id,
      AuthProvider.PASSWORD,
    );

    return {
      id: user.id,
      email: user.email,
      emailVerified: user.emailVerified,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      status: user.status,
      hasPassword: passwordIdentity !== null,
    };
  }
}
