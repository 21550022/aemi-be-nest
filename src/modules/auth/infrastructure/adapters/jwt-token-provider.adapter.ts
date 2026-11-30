import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { JwtSigner, JwtVerifier } from '@nestjs/authentication';
import type { ConfigType } from '@nestjs/config';
import type { AuthenticatedUser } from '../../../../common/decorators/current-user.decorator.js';
import { authConfig } from '../../../../config/auth.config.js';
import type { TokenVerifierPort } from '../../../../core/guards/shopfront-auth.guard.js';
import type {
  AccessTokenPayload,
  AuthTokenPair,
  TokenProviderPort,
} from '../../application/interfaces/outbound/token-provider.interface.js';
import { InvalidCredentialsException } from '../../domain/exceptions/auth.exception.js';

@Injectable()
export class JwtTokenProviderAdapter implements TokenProviderPort, TokenVerifierPort {
  private readonly jwtSigner: JwtSigner;
  private readonly jwtVerifier: JwtVerifier;

  constructor(
    @Inject(authConfig.KEY)
    private readonly config: ConfigType<typeof authConfig>,
  ) {
    const allowShortSecret = Buffer.byteLength(config.jwtSecret, 'utf8') < 32;
    this.jwtSigner = new JwtSigner({
      key: config.jwtSecret,
      ttl: `${config.accessTokenTtlSeconds}s`,
      allowShortSecret,
    });
    this.jwtVerifier = new JwtVerifier({
      key: config.jwtSecret,
      allowShortSecret,
    });
  }

  async issueTokenPair(payload: AccessTokenPayload): Promise<AuthTokenPair> {
    const accessToken = this.jwtSigner.sign({
      sub: payload.sub,
      email: payload.email,
    });
    const refreshToken = randomBytes(48).toString('base64url');

    return {
      accessToken,
      refreshToken,
      expiresIn: this.config.accessTokenTtlSeconds,
    };
  }

  async verifyAccessToken(token: string): Promise<AuthenticatedUser> {
    const claims = await this.jwtVerifier.verify(token);
    if (typeof claims.sub !== 'string' || typeof claims.email !== 'string') {
      throw new InvalidCredentialsException('Invalid access token claims');
    }

    return {
      userId: claims.sub,
      email: claims.email,
    };
  }

  hashRefreshToken(refreshToken: string): string {
    return createHash('sha256').update(refreshToken).digest('hex');
  }

  getRefreshTokenTtlSeconds(): number {
    return this.config.refreshTokenTtlSeconds;
  }
}
