import { registerAs } from '@nestjs/config';

export interface AppConfigOptions {
  readonly nodeEnv: string;
  readonly port: number;
}

export const appConfig = registerAs('app', (): AppConfigOptions => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 8000),
}));
