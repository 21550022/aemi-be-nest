import { PasswordHasher } from '@nestjs/authentication';
import type { DataSource } from 'typeorm';
import type { Seeder } from './seed.interface.js';

export const DEMO_SHOPFRONT_EMAIL = 'demo.shopfront@aemi.vn';
export const DEMO_SHOPFRONT_PASSWORD = 'AemiDemo@2026';
export const DEMO_SHOPFRONT_DISPLAY_NAME = 'Demo Shopfront User';

interface UpsertedUserRow {
  id: string;
}

export class AuthDemoUserSeeder implements Seeder {
  readonly name = 'AuthDemoUserSeeder';

  async run(dataSource: DataSource): Promise<void> {
    const hasher = new PasswordHasher();
    const secretHash = await hasher.hash(DEMO_SHOPFRONT_PASSWORD);

    const rows: UpsertedUserRow[] = await dataSource.query(
      `
      INSERT INTO "users" ("email", "email_verified", "display_name", "status")
      VALUES ($1, $2, $3, $4)
      ON CONFLICT ("email") DO UPDATE
      SET "email_verified" = EXCLUDED."email_verified",
          "display_name" = EXCLUDED."display_name",
          "status" = EXCLUDED."status",
          "updated_at" = now()
      RETURNING "id"
      `,
      [DEMO_SHOPFRONT_EMAIL, true, DEMO_SHOPFRONT_DISPLAY_NAME, 'ACTIVE'],
    );

    const userId = rows[0]?.id;
    if (!userId) {
      throw new Error('Failed to upsert demo shopfront user');
    }

    await dataSource.query(
      `
      INSERT INTO "auth_identities" ("user_id", "provider", "provider_subject", "secret_hash")
      VALUES ($1, $2, $3, $4)
      ON CONFLICT ("provider", "provider_subject") DO UPDATE
      SET "user_id" = EXCLUDED."user_id",
          "secret_hash" = EXCLUDED."secret_hash",
          "updated_at" = now()
      `,
      [userId, 'PASSWORD', DEMO_SHOPFRONT_EMAIL, secretHash],
    );
  }
}
