import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { DatabaseConfigOptions } from '../../config/database.config.js';
import { DatabaseHealthService } from './database-health.service.js';

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const db = configService.getOrThrow<DatabaseConfigOptions>('database');
        return {
          type: 'postgres',
          url: db.url,
          schema: db.schema,
          autoLoadEntities: true,
          synchronize: false,
          migrationsRun: false,
          installExtensions: false,
          extra: {
            max: db.poolMax,
            connectionTimeoutMillis: db.connectTimeoutMs,
            application_name: 'aemi-be-nest',
          },
        };
      },
    }),
  ],
  providers: [DatabaseHealthService],
  exports: [DatabaseHealthService],
})
export class DatabaseModule {}
