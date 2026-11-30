export const TOKEN_PROVIDER = Symbol('TOKEN_PROVIDER');

export interface AccessTokenPayload {
  sub: string;
  email: string;
}

export interface AuthTokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface TokenProviderPort {
  issueTokenPair(payload: AccessTokenPayload): Promise<AuthTokenPair>;
  hashRefreshToken(refreshToken: string): string;
  getRefreshTokenTtlSeconds(): number;
}
