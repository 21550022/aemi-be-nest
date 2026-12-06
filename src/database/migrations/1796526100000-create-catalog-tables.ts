import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCatalogTables1796526100000 implements MigrationInterface {
  name = 'CreateCatalogTables1796526100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "categories" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "parent_id" uuid,
        "name" varchar(150) NOT NULL,
        "slug" varchar(150) NOT NULL,
        "sort_order" int NOT NULL DEFAULT 0,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "PK_categories_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_categories_slug" UNIQUE ("slug"),
        CONSTRAINT "FK_categories_parent_id" FOREIGN KEY ("parent_id") REFERENCES "categories"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_categories_parent_id" ON "categories" ("parent_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_categories_is_active_sort_order" ON "categories" ("is_active", "sort_order")`,
    );

    await queryRunner.query(`
      CREATE TABLE "brands" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(150) NOT NULL,
        "slug" varchar(150) NOT NULL,
        "logo_url" varchar(500),
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "PK_brands_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_brands_slug" UNIQUE ("slug")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_brands_is_active_name" ON "brands" ("is_active", "name")`,
    );

    await queryRunner.query(`
      CREATE TABLE "products" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "category_id" uuid NOT NULL,
        "brand_id" uuid NOT NULL,
        "name" varchar(255) NOT NULL,
        "slug" varchar(255) NOT NULL,
        "description" text,
        "thumbnail_url" varchar(500),
        "status" varchar(32) NOT NULL DEFAULT 'DRAFT',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "PK_products_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_products_slug" UNIQUE ("slug"),
        CONSTRAINT "FK_products_category_id" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_products_brand_id" FOREIGN KEY ("brand_id") REFERENCES "brands"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_products_category_id" ON "products" ("category_id")`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_products_brand_id" ON "products" ("brand_id")`);
    await queryRunner.query(
      `CREATE INDEX "IDX_products_status_created_at" ON "products" ("status", "created_at")`,
    );

    await queryRunner.query(`
      CREATE TABLE "product_skus" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "product_id" uuid NOT NULL,
        "sku_code" varchar(100) NOT NULL,
        "name" varchar(150) NOT NULL,
        "price" bigint NOT NULL,
        "compare_at_price" bigint,
        "stock_qty" int NOT NULL DEFAULT 0,
        "min_order_qty" int NOT NULL DEFAULT 1,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "PK_product_skus_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_product_skus_sku_code" UNIQUE ("sku_code"),
        CONSTRAINT "FK_product_skus_product_id" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_product_skus_product_id_is_active" ON "product_skus" ("product_id", "is_active")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_product_skus_product_id_is_active"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "product_skus"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_products_status_created_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_products_brand_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_products_category_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "products"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_brands_is_active_name"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "brands"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_categories_is_active_sort_order"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_categories_parent_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "categories"`);
  }
}
