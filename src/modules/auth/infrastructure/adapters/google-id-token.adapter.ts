import { Inject, Injectable } from '@nestjs/common';
import { JwksClient, JwtVerifier } from '@nestjs/authentication';
import type { ConfigType } from '@nestjs/config';
import { authConfig } from '../../../../config/auth.config.js';
import type {
  GoogleTokenClaims,
  GoogleTokenVerifierPort,
} from '../../application/interfaces/outbound/google-token-verifier.interface.js';
import { InvalidCredentialsException } from '../../domain/exceptions/auth.exception.js';

const GOOGLE_JWKS_URI = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'] as const;

@Injectable()
export class GoogleIdTokenAdapter implements GoogleTokenVerifierPort {
  private readonly jwksClient = new JwksClient(GOOGLE_JWKS_URI);
  private verifier?: JwtVerifier;

  constructor(
    @Inject(authConfig.KEY)
    private readonly config: ConfigType<typeof authConfig>,
  ) {}

  async verifyIdToken(idToken: string): Promise<GoogleTokenClaims> {
    const verifier = this.getVerifier();

    let claims: Record<string, unknown>;
    try {
      claims = await verifier.verify(idToken);
    } catch {
      throw new InvalidCredentialsException('Invalid Google ID token');
    }

    if (typeof claims.sub !== 'string' || typeof claims.email !== 'string') {
      throw new InvalidCredentialsException('Google ID token missing required claims');
    }

    return {
      sub: claims.sub,
      email: claims.email,
      emailVerified: claims.email_verified === true,
      name: typeof claims.name === 'string' ? claims.name : null,
      picture: typeof claims.picture === 'string' ? claims.picture : null,
    };
  }

  private getVerifier(): JwtVerifier {
    if (!this.config.googleClientId) {
      throw new InvalidCredentialsException('Google client ID is not configured');
    }

    if (!this.verifier) {
      this.verifier = new JwtVerifier({
        jwks: this.jwksClient,
        issuer: GOOGLE_ISSUERS,
        audience: this.config.googleClientId,
        clockTolerance: '30s',
      });
    }

    return this.verifier;
  }
}
