import { Inject, Injectable } from '@nestjs/common';
import type {
  AuthCredentials,
  AuthStrategy,
  VerifiedIdentity,
} from '../../application/interfaces/outbound/auth-strategy.interface.js';
import {
  GOOGLE_TOKEN_VERIFIER,
  type GoogleTokenVerifierPort,
} from '../../application/interfaces/outbound/google-token-verifier.interface.js';
import { AuthProvider } from '../../domain/enums/auth-provider.enum.js';
import { InvalidCredentialsException } from '../../domain/exceptions/auth.exception.js';

@Injectable()
export class GoogleAuthStrategy implements AuthStrategy {
  readonly provider = AuthProvider.GOOGLE;

  constructor(
    @Inject(GOOGLE_TOKEN_VERIFIER)
    private readonly googleTokenVerifier: GoogleTokenVerifierPort,
  ) {}

  async authenticate(credentials: AuthCredentials): Promise<VerifiedIdentity> {
    const rawIdToken = 'idToken' in credentials ? credentials.idToken : undefined;
    const idToken = typeof rawIdToken === 'string' ? rawIdToken.trim() : '';
    if (!idToken) {
      throw new InvalidCredentialsException('Google ID token is required');
    }

    const claims = await this.googleTokenVerifier.verifyIdToken(idToken);
    const displayName = claims.name?.trim() || claims.email.split('@')[0] || claims.email;

    return {
      provider: AuthProvider.GOOGLE,
      providerSubject: claims.sub,
      email: claims.email,
      emailVerified: claims.emailVerified,
      displayName,
      avatarUrl: claims.picture ?? null,
    };
  }
}
