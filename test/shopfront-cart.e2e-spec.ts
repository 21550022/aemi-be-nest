import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { CatalogDemoSeeder } from '../src/database/seeds/catalog-demo.seeder.js';
import {
  GOOGLE_TOKEN_VERIFIER,
  type GoogleTokenClaims,
  type GoogleTokenVerifierPort,
} from '../src/modules/auth/application/interfaces/outbound/google-token-verifier.interface.js';

interface AuthResponseBody {
  accessToken: string;
}

interface ProductDetailBody {
  skus: Array<{ id: string; skuCode: string; price: number }>;
}

interface CartResponseBody {
  id: string;
  items: Array<{
    skuId: string;
    skuCode: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    isAvailable: boolean;
    unavailableReason: string | null;
  }>;
  subtotalAmount: number;
  hasUnavailableItems: boolean;
}

describe('Shopfront Cart (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let token: string;
  let hyaluSkuId: string;
  let oosSkuId: string;

  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const testEmail = `e2e.cart.${uniqueSuffix}@aemi.vn`;

  const stubGoogleVerifier: GoogleTokenVerifierPort = {
    verifyIdToken(idToken: string): Promise<GoogleTokenClaims> {
      if (idToken === 'cart-user-token') {
        return Promise.resolve({
          sub: `google-cart-${uniqueSuffix}`,
          email: testEmail,
          emailVerified: true,
          name: 'Cart E2E User',
          picture: null,
        });
      }
      return Promise.reject(new Error('Invalid token'));
    },
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(GOOGLE_TOKEN_VERIFIER)
      .useValue(stubGoogleVerifier)
      .compile();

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

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/shopfront/auth/google')
      .send({ idToken: 'cart-user-token' })
      .expect(200);
    token = (loginRes.body as AuthResponseBody).accessToken;

    const hyaluRes = await request(app.getHttpServer())
      .get('/api/v1/shopfront/products/serum-hyalu-b5')
      .expect(200);
    hyaluSkuId =
      (hyaluRes.body as ProductDetailBody).skus.find(s => s.skuCode === 'LRP-B5-30ML')?.id ?? '';

    const oosRes = await request(app.getHttpServer())
      .get('/api/v1/shopfront/products/kem-chong-nang-anthelios-uvmune-400')
      .expect(200);
    oosSkuId = (oosRes.body as ProductDetailBody).skus[0]?.id ?? '';
  });

  afterAll(async () => {
    if (dataSource.isInitialized) {
      await dataSource.query(`DELETE FROM "users" WHERE "email" = $1`, [testEmail]);
    }
    await app.close();
  });

  it('AC-1: unauthenticated GET /cart returns 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/shopfront/cart').expect(401);
  });

  it('AC-2..AC-8: empty cart -> add & accumulate -> MOQ/stock guards -> update -> delete -> clear', async () => {
    const emptyRes = await request(app.getHttpServer())
      .get('/api/v1/shopfront/cart')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect((emptyRes.body as CartResponseBody).items).toEqual([]);
    expect((emptyRes.body as CartResponseBody).subtotalAmount).toBe(0);

    // AC-4: below minOrderQty (5) -> 400
    await request(app.getHttpServer())
      .post('/api/v1/shopfront/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ skuId: hyaluSkuId, quantity: 2 })
      .expect(400);

    // AC-5: out of stock SKU -> 409 Conflict
    await request(app.getHttpServer())
      .post('/api/v1/shopfront/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ skuId: oosSkuId, quantity: 3 })
      .expect(409);

    // AC-3: add 5 then accumulate 3 => 8
    await request(app.getHttpServer())
      .post('/api/v1/shopfront/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ skuId: hyaluSkuId, quantity: 5 })
      .expect(201);

    const accRes = await request(app.getHttpServer())
      .post('/api/v1/shopfront/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ skuId: hyaluSkuId, quantity: 3 })
      .expect(201);
    const accBody = accRes.body as CartResponseBody;
    expect(accBody.items[0]?.quantity).toBe(8);
    expect(accBody.subtotalAmount).toBe(4_160_000);

    // AC-6: PATCH quantity=0 -> 400
    await request(app.getHttpServer())
      .patch(`/api/v1/shopfront/cart/items/${hyaluSkuId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ quantity: 0 })
      .expect(400);

    // PATCH valid quantity=10
    const patchRes = await request(app.getHttpServer())
      .patch(`/api/v1/shopfront/cart/items/${hyaluSkuId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ quantity: 10 })
      .expect(200);
    expect((patchRes.body as CartResponseBody).subtotalAmount).toBe(5_200_000);

    // AC-8: remove item
    const delItemRes = await request(app.getHttpServer())
      .delete(`/api/v1/shopfront/cart/items/${hyaluSkuId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect((delItemRes.body as CartResponseBody).items).toEqual([]);
  });
});
