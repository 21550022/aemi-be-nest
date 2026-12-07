import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAddressesTable1796594400000 implements MigrationInterface {
  name = 'CreateAddressesTable1796594400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "addresses" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "recipient_name" varchar(150) NOT NULL,
        "phone" varchar(20) NOT NULL,
        "full_address" varchar(500) NOT NULL,
        "is_default" boolean NOT NULL DEFAULT false,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "PK_addresses_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_addresses_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_addresses_user_id_is_default" ON "addresses" ("user_id", "is_default")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_addresses_user_id_is_default"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "addresses"`);
  }
}
