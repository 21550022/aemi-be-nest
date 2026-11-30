import { Inject, Injectable } from '@nestjs/common';
import {
  AUTH_IDENTITY_REPOSITORY,
  type AuthIdentityRepository,
} from '../../application/interfaces/outbound/auth-identity-repository.interface.js';
import type {
  AuthCredentials,
  AuthStrategy,
  VerifiedIdentity,
} from '../../application/interfaces/outbound/auth-strategy.interface.js';
import {
  PASSWORD_HASHER,
  type PasswordHasherPort,
} from '../../application/interfaces/outbound/password-hasher.interface.js';
import { AuthProvider } from '../../domain/enums/auth-provider.enum.js';
import { InvalidCredentialsException } from '../../domain/exceptions/auth.exception.js';

@Injectable()
export class PasswordAuthStrategy implements AuthStrategy {
  readonly provider = AuthProvider.PASSWORD;

  constructor(
    @Inject(AUTH_IDENTITY_REPOSITORY)
    private readonly authIdentityRepository: AuthIdentityRepository,
    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: PasswordHasherPort,
  ) {}

  async authenticate(credentials: AuthCredentials): Promise<VerifiedIdentity> {
    const rawEmail = 'email' in credentials ? credentials.email : undefined;
    const rawPassword = 'password' in credentials ? credentials.password : undefined;
    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
    const password = typeof rawPassword === 'string' ? rawPassword : '';

    if (!email || !password) {
      throw new InvalidCredentialsException();
    }

    const identity = await this.authIdentityRepository.findByProviderAndSubject(
      AuthProvider.PASSWORD,
      email,
    );

    if (!identity || !identity.secretHash) {
      await this.passwordHasher.verify(password, '');
      throw new InvalidCredentialsException();
    }

    const isPasswordValid = await this.passwordHasher.verify(password, identity.secretHash);
    if (!isPasswordValid) {
      throw new InvalidCredentialsException();
    }

    return {
      provider: AuthProvider.PASSWORD,
      providerSubject: identity.providerSubject,
      email: identity.providerSubject,
      emailVerified: true,
      displayName: identity.providerSubject.split('@')[0] || identity.providerSubject,
      avatarUrl: null,
    };
  }
}
