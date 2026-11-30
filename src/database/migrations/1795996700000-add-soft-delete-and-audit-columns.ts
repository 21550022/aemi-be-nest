import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSoftDeleteAndAuditColumns1795996700000 implements MigrationInterface {
  name = 'AddSoftDeleteAndAuditColumns1795996700000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN IF NOT EXISTS "deleted_at" timestamptz
    `);

    await queryRunner.query(`
      ALTER TABLE "auth_identities"
      ADD COLUMN IF NOT EXISTS "deleted_at" timestamptz
    `);

    await queryRunner.query(`
      ALTER TABLE "auth_sessions"
      ADD COLUMN IF NOT EXISTS "updated_at" timestamptz NOT NULL DEFAULT now(),
      ADD COLUMN IF NOT EXISTS "deleted_at" timestamptz
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "auth_sessions"
      DROP COLUMN IF EXISTS "deleted_at",
      DROP COLUMN IF EXISTS "updated_at"
    `);

    await queryRunner.query(`
      ALTER TABLE "auth_identities"
      DROP COLUMN IF EXISTS "deleted_at"
    `);

    await queryRunner.query(`
      ALTER TABLE "users"
      DROP COLUMN IF EXISTS "deleted_at"
    `);
  }
}
