import { registerAs } from '@nestjs/config';

export interface DatabaseConfigOptions {
  readonly url: string;
  readonly schema: string;
  readonly poolMax: number;
  readonly connectTimeoutMs: number;
}

export const databaseConfig = registerAs('database', (): DatabaseConfigOptions => ({
  url: process.env.DATABASE_URL ?? '',
  schema: 'public',
  poolMax: Number(process.env.DB_POOL_MAX ?? 10),
  connectTimeoutMs: Number(process.env.DB_CONNECT_TIMEOUT_MS ?? 3000),
}));
