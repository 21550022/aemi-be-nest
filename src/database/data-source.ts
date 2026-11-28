import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { databaseConfig } from '../config/database.config.js';

const db = databaseConfig();

const AppDataSource = new DataSource({
  type: 'postgres',
  url: db.url,
  schema: db.schema,
  synchronize: false,
  migrationsRun: false,
  installExtensions: false,
  entities: ['dist/modules/**/infrastructure/persistence/entities/*.entity.js'],
  migrations: ['dist/database/migrations/*.js'],
  extra: {
    max: db.poolMax,
    connectionTimeoutMillis: db.connectTimeoutMs,
    application_name: 'aemi-be-nest-cli',
  },
});

export default AppDataSource;
