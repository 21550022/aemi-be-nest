import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { CatalogDemoSeeder } from '../src/database/seeds/catalog-demo.seeder.js';

interface CategoryNodeBody {
  id: string;
  slug: string;
  children: CategoryNodeBody[];
}

interface BrandBody {
  id: string;
  slug: string;
}

interface ProductListBody {
  items: Array<{
    slug: string;
    skus: Array<{ skuCode: string; price: number; stockQty: number; isOutOfStock: boolean }>;
  }>;
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface ProductDetailBody {
  slug: string;
  skus: Array<{ skuCode: string; price: number; stockQty: number; isOutOfStock: boolean }>;
}

describe('Shopfront Catalog (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();
    dataSource = app.get(DataSource);
    await new CatalogDemoSeeder().run(dataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  it('AC-1: GET /api/v1/shopfront/categories returns active category tree', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/shopfront/categories')
      .expect(200);

    const body = response.body as CategoryNodeBody[];
    const skincare = body.find(c => c.slug === 'cham-soc-da');
    expect(skincare).toBeDefined();
    expect(skincare?.children.map(c => c.slug)).toContain('serum-dac-tri');
  });

  it('AC-2: GET /api/v1/shopfront/brands returns active brands', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/shopfront/brands').expect(200);

    const body = response.body as BrandBody[];
    expect(body.map(b => b.slug)).toEqual(expect.arrayContaining(['la-roche-posay', 'bioderma']));
  });

  it('AC-3 & AC-4: GET /api/v1/shopfront/products filters parent+child category and excludes DRAFT', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/shopfront/products?categorySlug=cham-soc-da')
      .expect(200);

    const body = response.body as ProductListBody;
    const slugs = body.items.map(item => item.slug);
    expect(slugs).toContain('serum-hyalu-b5');
    expect(slugs).not.toContain('serum-retinol-b3');
    expect(body.meta.page).toBe(1);
    expect(body.meta.limit).toBe(20);
  });

  it('AC-5: GET /api/v1/shopfront/products?q=LRP-B5 searches by SKU code', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/shopfront/products?q=LRP-B5')
      .expect(200);

    const body = response.body as ProductListBody;
    expect(body.items.map(item => item.slug)).toEqual(['serum-hyalu-b5']);
    expect(body.items[0]?.skus[0]?.price).toBe(520000);
  });

  it('AC-6: GET /api/v1/shopfront/products/:slug returns out-of-stock SKU with stockQty=0', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/shopfront/products/kem-chong-nang-anthelios-uvmune-400')
      .expect(200);

    const body = response.body as ProductDetailBody;
    expect(body.slug).toBe('kem-chong-nang-anthelios-uvmune-400');
    expect(body.skus[0]?.stockQty).toBe(0);
    expect(body.skus[0]?.isOutOfStock).toBe(true);
  });

  it('AC-7: GET /api/v1/shopfront/products/:slug returns 404 for DRAFT or non-existent slug', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/shopfront/products/serum-retinol-b3')
      .expect(404);
    await request(app.getHttpServer()).get('/api/v1/shopfront/products/khong-ton-tai').expect(404);
  });

  it('BR-5: GET /api/v1/shopfront/products?limit=101 returns 400 Bad Request', async () => {
    await request(app.getHttpServer()).get('/api/v1/shopfront/products?limit=101').expect(400);
  });
});
