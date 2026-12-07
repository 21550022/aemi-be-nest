import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOrdersTables1796630000000 implements MigrationInterface {
  name = 'CreateOrdersTables1796630000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "orders" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "order_code" varchar(40) NOT NULL,
        "status" varchar(32) NOT NULL DEFAULT 'PENDING',
        "payment_method" varchar(32) NOT NULL,
        "payment_status" varchar(32) NOT NULL DEFAULT 'UNPAID',
        "shipping_address_snapshot" jsonb NOT NULL,
        "subtotal_amount" bigint NOT NULL,
        "total_amount" bigint NOT NULL,
        "note" text,
        "idempotency_key" varchar(100),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "PK_orders_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_orders_order_code" UNIQUE ("order_code"),
        CONSTRAINT "FK_orders_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_orders_user_id_created_at" ON "orders" ("user_id", "created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_orders_user_id_status" ON "orders" ("user_id", "status")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_orders_user_idempotency_key" ON "orders" ("user_id", "idempotency_key") WHERE "idempotency_key" IS NOT NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE "order_items" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "order_id" uuid NOT NULL,
        "sku_id" uuid NOT NULL,
        "sku_code_snapshot" varchar(100) NOT NULL,
        "sku_name_snapshot" varchar(255) NOT NULL,
        "unit_price" bigint NOT NULL,
        "quantity" int NOT NULL,
        "line_total" bigint NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_order_items_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_order_items_order_sku" UNIQUE ("order_id", "sku_id"),
        CONSTRAINT "CHK_order_items_quantity_positive" CHECK ("quantity" > 0),
        CONSTRAINT "CHK_order_items_unit_price_non_negative" CHECK ("unit_price" >= 0),
        CONSTRAINT "CHK_order_items_line_total_non_negative" CHECK ("line_total" >= 0),
        CONSTRAINT "FK_order_items_order_id" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_order_items_sku_id" FOREIGN KEY ("sku_id") REFERENCES "product_skus"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_order_items_order_id" ON "order_items" ("order_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_order_items_order_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "order_items"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_orders_user_idempotency_key"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_orders_user_id_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_orders_user_id_created_at"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "orders"`);
  }
}
