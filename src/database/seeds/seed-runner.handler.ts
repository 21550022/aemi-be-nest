import { pathToFileURL } from 'node:url';
import { Logger } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import AppDataSource from '../data-source.js';
import { AuthDemoUserSeeder } from './auth-demo-user.seeder.js';
import { CatalogDemoSeeder } from './catalog-demo.seeder.js';
import type { Seeder } from './seed.interface.js';

export const REGISTERED_SEEDERS: readonly Seeder[] = [
  new AuthDemoUserSeeder(),
  new CatalogDemoSeeder(),
];

export async function runSeeds(dataSource: DataSource, seeders: readonly Seeder[]): Promise<void> {
  const logger = new Logger('SeedRunner');

  if (!dataSource.isInitialized) {
    await dataSource.initialize();
  }

  try {
    logger.log(`Running ${seeders.length} seeders...`);
    for (const seeder of seeders) {
      const startedAt = Date.now();
      await seeder.run(dataSource);
      logger.log(`Completed seeder ${seeder.name} in ${Date.now() - startedAt}ms`);
    }
    logger.log('All seeders finished');
  } finally {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  }
}

const isCliEntrypoint =
  typeof process.argv[1] === 'string' && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isCliEntrypoint) {
  await runSeeds(AppDataSource, REGISTERED_SEEDERS);
}
