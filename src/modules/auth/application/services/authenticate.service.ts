import { Inject, Injectable } from '@nestjs/common';
import {
  USER_ACCOUNTS_USE_CASE,
  type UserAccountsUseCase,
} from '../../../users/application/interfaces/inbound/user-accounts.interface.js';
import type { User } from '../../../users/domain/models/user.model.js';
import { AuthProvider } from '../../domain/enums/auth-provider.enum.js';
import {
  InvalidCredentialsException,
  UnverifiedProviderEmailException,
} from '../../domain/exceptions/auth.exception.js';
import { AuthIdentity } from '../../domain/models/auth-identity.model.js';
import { AuthSession } from '../../domain/models/auth-session.model.js';
import type {
  AuthenticateResult,
  AuthenticateUseCase,
} from '../interfaces/inbound/authenticate.interface.js';
import {
  AUTH_IDENTITY_REPOSITORY,
  type AuthIdentityRepository,
} from '../interfaces/outbound/auth-identity-repository.interface.js';
import {
  AUTH_SESSION_REPOSITORY,
  type AuthSessionRepository,
} from '../interfaces/outbound/auth-session-repository.interface.js';
import type {
  AuthCredentials,
  VerifiedIdentity,
} from '../interfaces/outbound/auth-strategy.interface.js';
import {
  TOKEN_PROVIDER,
  type TokenProviderPort,
} from '../interfaces/outbound/token-provider.interface.js';
import { AuthStrategyRegistry } from './auth-strategy.registry.js';

@Injectable()
export class AuthenticateService implements AuthenticateUseCase {
  constructor(
    private readonly strategyRegistry: AuthStrategyRegistry,
    @Inject(AUTH_IDENTITY_REPOSITORY)
    private readonly authIdentityRepository: AuthIdentityRepository,
    @Inject(AUTH_SESSION_REPOSITORY)
    private readonly authSessionRepository: AuthSessionRepository,
    @Inject(TOKEN_PROVIDER)
    private readonly tokenProvider: TokenProviderPort,
    @Inject(USER_ACCOUNTS_USE_CASE)
    private readonly userAccountsUseCase: UserAccountsUseCase,
  ) {}

  async authenticate(
    provider: AuthProvider,
    credentials: AuthCredentials,
  ): Promise<AuthenticateResult> {
    const strategy = this.strategyRegistry.get(provider);
    const verified = await strategy.authenticate(credentials);
    const user = await this.resolveOrLinkUser(verified);

    user.ensureActive();

    const tokenPair = await this.tokenProvider.issueTokenPair({
      sub: user.id,
      email: user.email,
    });

    const expiresAt = new Date(Date.now() + this.tokenProvider.getRefreshTokenTtlSeconds() * 1000);
    const session = AuthSession.create({
      userId: user.id,
      refreshTokenHash: this.tokenProvider.hashRefreshToken(tokenPair.refreshToken),
      expiresAt,
    });
    await this.authSessionRepository.save(session);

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

  private async resolveOrLinkUser(verified: VerifiedIdentity): Promise<User> {
    const existingIdentity = await this.authIdentityRepository.findByProviderAndSubject(
      verified.provider,
      verified.providerSubject,
    );

    if (existingIdentity) {
      const user = await this.userAccountsUseCase.findById(existingIdentity.userId);
      if (!user) {
        throw new InvalidCredentialsException();
      }
      return user;
    }

    if (!verified.emailVerified) {
      throw new UnverifiedProviderEmailException();
    }

    let user = await this.userAccountsUseCase.findByEmail(verified.email);
    if (!user) {
      user = await this.userAccountsUseCase.createFromVerifiedIdentity({
        email: verified.email,
        emailVerified: verified.emailVerified,
        displayName: verified.displayName,
        avatarUrl: verified.avatarUrl ?? null,
      });
    }

    const identity = AuthIdentity.create({
      userId: user.id,
      provider: verified.provider,
      providerSubject: verified.providerSubject,
    });
    await this.authIdentityRepository.save(identity);

    return user;
  }
}
