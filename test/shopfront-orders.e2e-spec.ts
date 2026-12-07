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
  skus: Array<{ id: string; skuCode: string; stockQty: number }>;
}

interface OrderResponseBody {
  id: string;
  orderCode: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotalAmount: number;
  totalAmount: number;
  itemsCount: number;
  items: Array<{ skuId: string; skuCodeSnapshot: string; quantity: number; lineTotal: number }>;
  shippingAddressSnapshot: { recipientName: string; phone: string; fullAddress: string };
}

interface PaginatedOrdersBody {
  items: OrderResponseBody[];
  meta: { total: number };
}

describe('Shopfront Orders (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let token1: string;
  let token2: string;
  let hyaluSkuId: string;
  let initialStockQty: number;

  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email1 = `e2e.order1.${uniqueSuffix}@aemi.vn`;
  const email2 = `e2e.order2.${uniqueSuffix}@aemi.vn`;

  const stubGoogleVerifier: GoogleTokenVerifierPort = {
    verifyIdToken(idToken: string): Promise<GoogleTokenClaims> {
      if (idToken === 'order-user-1') {
        return Promise.resolve({
          sub: `google-order1-${uniqueSuffix}`,
          email: email1,
          emailVerified: true,
          name: 'Order User 1',
          picture: null,
        });
      }
      if (idToken === 'order-user-2') {
        return Promise.resolve({
          sub: `google-order2-${uniqueSuffix}`,
          email: email2,
          emailVerified: true,
          name: 'Order User 2',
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

    const login1 = await request(app.getHttpServer())
      .post('/api/v1/shopfront/auth/google')
      .send({ idToken: 'order-user-1' })
      .expect(200);
    token1 = (login1.body as AuthResponseBody).accessToken;

    const login2 = await request(app.getHttpServer())
      .post('/api/v1/shopfront/auth/google')
      .send({ idToken: 'order-user-2' })
      .expect(200);
    token2 = (login2.body as AuthResponseBody).accessToken;

    const prodRes = await request(app.getHttpServer())
      .get('/api/v1/shopfront/products/serum-hyalu-b5')
      .expect(200);
    const targetSku = (prodRes.body as ProductDetailBody).skus.find(
      s => s.skuCode === 'LRP-B5-30ML',
    );
    hyaluSkuId = targetSku?.id ?? '';
    initialStockQty = targetSku?.stockQty ?? 0;
  });

  afterAll(async () => {
    if (dataSource.isInitialized) {
      await dataSource.query(
        `DELETE FROM "order_items" WHERE "order_id" IN (SELECT "id" FROM "orders" WHERE "user_id" IN (SELECT "id" FROM "users" WHERE "email" IN ($1, $2)))`,
        [email1, email2],
      );
      await dataSource.query(
        `DELETE FROM "orders" WHERE "user_id" IN (SELECT "id" FROM "users" WHERE "email" IN ($1, $2))`,
        [email1, email2],
      );
      await dataSource.query(`DELETE FROM "users" WHERE "email" IN ($1, $2)`, [email1, email2]);
    }
    await app.close();
  });

  it('AC-1: unauthenticated POST /orders/checkout returns 401', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/shopfront/orders/checkout')
      .send({ paymentMethod: 'COD' })
      .expect(401);
  });

  it('AC-2..AC-9: end-to-end checkout -> idempotency -> list?status -> cross-user 404 -> cancel restores stock', async () => {
    // AC-4: no default address -> 400
    await request(app.getHttpServer())
      .post('/api/v1/shopfront/orders/checkout')
      .set('Authorization', `Bearer ${token1}`)
      .send({ paymentMethod: 'BANK_TRANSFER' })
      .expect(400);

    // Create default address
    await request(app.getHttpServer())
      .post('/api/v1/shopfront/addresses')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        recipientName: 'Chị Lan (Spa Aemi)',
        phone: '0901234567',
        fullAddress: '123 Nguyễn Huệ, Q1, TP.HCM',
        isDefault: true,
      })
      .expect(201);

    // AC-4: empty cart -> 400
    await request(app.getHttpServer())
      .post('/api/v1/shopfront/orders/checkout')
      .set('Authorization', `Bearer ${token1}`)
      .send({ paymentMethod: 'BANK_TRANSFER' })
      .expect(400);

    // Add 10 units to cart
    await request(app.getHttpServer())
      .post('/api/v1/shopfront/cart/items')
      .set('Authorization', `Bearer ${token1}`)
      .send({ skuId: hyaluSkuId, quantity: 10 })
      .expect(201);

    // AC-2: checkout succeeds
    const idemKey = `e2e-idem-${uniqueSuffix}`;
    const checkoutRes = await request(app.getHttpServer())
      .post('/api/v1/shopfront/orders/checkout')
      .set('Authorization', `Bearer ${token1}`)
      .send({ paymentMethod: 'BANK_TRANSFER', idempotencyKey: idemKey, note: 'Giao sáng' })
      .expect(201);
    const order = checkoutRes.body as OrderResponseBody;
    expect(order.status).toBe('PENDING');
    expect(order.paymentStatus).toBe('UNPAID');
    expect(order.totalAmount).toBe(5_200_000);
    expect(order.itemsCount).toBe(1);
    expect(order.items[0]?.skuCodeSnapshot).toBe('LRP-B5-30ML');

    // Stock reduced by 10
    const afterCheckoutProd = await request(app.getHttpServer())
      .get('/api/v1/shopfront/products/serum-hyalu-b5')
      .expect(200);
    const stockAfterCheckout = (afterCheckoutProd.body as ProductDetailBody).skus.find(
      s => s.id === hyaluSkuId,
    )?.stockQty;
    expect(stockAfterCheckout).toBe(initialStockQty - 10);

    // AC-3: duplicate idempotencyKey returns same order without deducting stock again
    const dupRes = await request(app.getHttpServer())
      .post('/api/v1/shopfront/orders/checkout')
      .set('Authorization', `Bearer ${token1}`)
      .send({ paymentMethod: 'BANK_TRANSFER', idempotencyKey: idemKey })
      .expect(201);
    expect((dupRes.body as OrderResponseBody).id).toBe(order.id);

    // AC-6: list?status=PENDING
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/shopfront/orders?status=PENDING')
      .set('Authorization', `Bearer ${token1}`)
      .expect(200);
    expect((listRes.body as PaginatedOrdersBody).items.map(o => o.id)).toContain(order.id);

    // AC-9: user2 cannot view or cancel user1's order -> 404
    await request(app.getHttpServer())
      .get(`/api/v1/shopfront/orders/${order.id}`)
      .set('Authorization', `Bearer ${token2}`)
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/v1/shopfront/orders/${order.id}/cancel`)
      .set('Authorization', `Bearer ${token2}`)
      .expect(404);

    // AC-7: cancel PENDING order restores stock
    const cancelRes = await request(app.getHttpServer())
      .post(`/api/v1/shopfront/orders/${order.id}/cancel`)
      .set('Authorization', `Bearer ${token1}`)
      .expect(200);
    expect((cancelRes.body as OrderResponseBody).status).toBe('CANCELLED');

    const afterCancelProd = await request(app.getHttpServer())
      .get('/api/v1/shopfront/products/serum-hyalu-b5')
      .expect(200);
    const stockAfterCancel = (afterCancelProd.body as ProductDetailBody).skus.find(
      s => s.id === hyaluSkuId,
    )?.stockQty;
    expect(stockAfterCancel).toBe(initialStockQty);

    // AC-8: cancelling again returns 409 Conflict
    await request(app.getHttpServer())
      .post(`/api/v1/shopfront/orders/${order.id}/cancel`)
      .set('Authorization', `Bearer ${token1}`)
      .expect(409);
  });
});
