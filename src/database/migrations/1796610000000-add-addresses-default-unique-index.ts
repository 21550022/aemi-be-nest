import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAddressesDefaultUniqueIndex1796610000000 implements MigrationInterface {
  name = 'AddAddressesDefaultUniqueIndex1796610000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_addresses_user_default"
      ON "addresses" ("user_id")
      WHERE "is_default" = true AND "deleted_at" IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_addresses_user_default"`);
  }
}
