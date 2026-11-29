import { registerAs } from '@nestjs/config';

export interface AuthConfigOptions {
  readonly jwtSecret: string;
  readonly accessTokenTtlSeconds: number;
  readonly refreshTokenTtlSeconds: number;
  readonly googleClientId: string;
}

export const authConfig = registerAs('auth', (): AuthConfigOptions => ({
  jwtSecret: process.env.AUTH_JWT_SECRET ?? 'dev-insecure-jwt-secret-change-me',
  accessTokenTtlSeconds: Number(process.env.AUTH_ACCESS_TOKEN_TTL_SECONDS ?? 900),
  refreshTokenTtlSeconds: Number(process.env.AUTH_REFRESH_TOKEN_TTL_SECONDS ?? 604800),
  googleClientId: process.env.AUTH_GOOGLE_CLIENT_ID ?? '',
}));
