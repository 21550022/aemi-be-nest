import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUsersAndAuthTables1795996630000 implements MigrationInterface {
  name = 'CreateUsersAndAuthTables1795996630000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "email" varchar(255) NOT NULL,
        "email_verified" boolean NOT NULL DEFAULT false,
        "display_name" varchar(255) NOT NULL,
        "avatar_url" varchar(500),
        "status" varchar(32) NOT NULL DEFAULT 'ACTIVE',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_users_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "auth_identities" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "provider" varchar(32) NOT NULL,
        "provider_subject" varchar(255) NOT NULL,
        "secret_hash" varchar(500),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_auth_identities_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_auth_identities_provider_subject" UNIQUE ("provider", "provider_subject"),
        CONSTRAINT "FK_auth_identities_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_auth_identities_user_id" ON "auth_identities" ("user_id")
    `);

    await queryRunner.query(`
      CREATE TABLE "auth_sessions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "family_id" uuid NOT NULL,
        "refresh_token_hash" varchar(128) NOT NULL,
        "expires_at" timestamptz NOT NULL,
        "revoked_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_auth_sessions_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_auth_sessions_refresh_token_hash" UNIQUE ("refresh_token_hash"),
        CONSTRAINT "FK_auth_sessions_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_auth_sessions_user_id" ON "auth_sessions" ("user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_auth_sessions_family_id" ON "auth_sessions" ("family_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_auth_sessions_family_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_auth_sessions_user_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "auth_sessions"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_auth_identities_user_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "auth_identities"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);
  }
}
