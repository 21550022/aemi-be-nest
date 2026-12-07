import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import {
  GOOGLE_TOKEN_VERIFIER,
  type GoogleTokenClaims,
  type GoogleTokenVerifierPort,
} from '../src/modules/auth/application/interfaces/outbound/google-token-verifier.interface.js';

interface AuthResponseBody {
  accessToken: string;
}

interface AddressResponseBody {
  id: string;
  recipientName: string;
  phone: string;
  fullAddress: string;
  isDefault: boolean;
}

describe('Shopfront Addresses (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let tokenUser1: string;
  let tokenUser2: string;

  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email1 = `e2e.addr1.${uniqueSuffix}@aemi.vn`;
  const email2 = `e2e.addr2.${uniqueSuffix}@aemi.vn`;

  const stubGoogleVerifier: GoogleTokenVerifierPort = {
    verifyIdToken(idToken: string): Promise<GoogleTokenClaims> {
      if (idToken === 'token-user-1') {
        return Promise.resolve({
          sub: `google-addr1-${uniqueSuffix}`,
          email: email1,
          emailVerified: true,
          name: 'User 1',
          picture: null,
        });
      }
      if (idToken === 'token-user-2') {
        return Promise.resolve({
          sub: `google-addr2-${uniqueSuffix}`,
          email: email2,
          emailVerified: true,
          name: 'User 2',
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

    const login1 = await request(app.getHttpServer())
      .post('/api/v1/shopfront/auth/google')
      .send({ idToken: 'token-user-1' })
      .expect(200);
    tokenUser1 = (login1.body as AuthResponseBody).accessToken;

    const login2 = await request(app.getHttpServer())
      .post('/api/v1/shopfront/auth/google')
      .send({ idToken: 'token-user-2' })
      .expect(200);
    tokenUser2 = (login2.body as AuthResponseBody).accessToken;
  });

  afterAll(async () => {
    if (dataSource.isInitialized) {
      await dataSource.query(`DELETE FROM "users" WHERE "email" IN ($1, $2)`, [email1, email2]);
    }
    await app.close();
  });

  it('AC-1: unauthenticated GET /addresses returns 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/shopfront/addresses').expect(401);
  });

  it('AC-7: invalid phone returns 400 Bad Request', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/shopfront/addresses')
      .set('Authorization', `Bearer ${tokenUser1}`)
      .send({
        recipientName: 'Chị Lan',
        phone: 'invalid-phone',
        fullAddress: '123 Nguyễn Huệ',
      })
      .expect(400);
  });

  it('AC-2, AC-3, AC-5, AC-6: full CRUD + default lifecycle + cross-user isolation', async () => {
    // 1. First address auto becomes default
    const create1 = await request(app.getHttpServer())
      .post('/api/v1/shopfront/addresses')
      .set('Authorization', `Bearer ${tokenUser1}`)
      .send({
        recipientName: 'Chị Lan (Spa Aemi)',
        phone: '0901234567',
        fullAddress: '123 Nguyễn Huệ, Q1, TP.HCM',
        isDefault: false,
      })
      .expect(201);
    const addr1 = create1.body as AddressResponseBody;
    expect(addr1.isDefault).toBe(true);

    // 2. Second address with isDefault=true clears old default
    const create2 = await request(app.getHttpServer())
      .post('/api/v1/shopfront/addresses')
      .set('Authorization', `Bearer ${tokenUser1}`)
      .send({
        recipientName: 'Kho Quận 3',
        phone: '0909876543',
        fullAddress: '456 Võ Văn Tần, Q3, TP.HCM',
        isDefault: true,
      })
      .expect(201);
    const addr2 = create2.body as AddressResponseBody;
    expect(addr2.isDefault).toBe(true);

    // 3. Cannot directly unset default flag on the current default address (AC-8)
    await request(app.getHttpServer())
      .patch(`/api/v1/shopfront/addresses/${addr2.id}`)
      .set('Authorization', `Bearer ${tokenUser1}`)
      .send({ isDefault: false })
      .expect(400);

    // 4. Cross-user isolation: user2 cannot PATCH user1's address
    await request(app.getHttpServer())
      .patch(`/api/v1/shopfront/addresses/${addr1.id}`)
      .set('Authorization', `Bearer ${tokenUser2}`)
      .send({ recipientName: 'Hacker' })
      .expect(404);

    // 4. Deleting default address (addr2) auto-promotes addr1 to default
    await request(app.getHttpServer())
      .delete(`/api/v1/shopfront/addresses/${addr2.id}`)
      .set('Authorization', `Bearer ${tokenUser1}`)
      .expect(204);

    const listAfterDelete = await request(app.getHttpServer())
      .get('/api/v1/shopfront/addresses')
      .set('Authorization', `Bearer ${tokenUser1}`)
      .expect(200);
    const remaining = listAfterDelete.body as AddressResponseBody[];
    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.id).toBe(addr1.id);
    expect(remaining[0]?.isDefault).toBe(true);
  });
});
