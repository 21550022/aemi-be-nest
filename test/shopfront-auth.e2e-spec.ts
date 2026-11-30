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
  refreshToken: string;
  expiresIn: number;
  user: {
    id: string;
    email: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

interface CurrentUserBody {
  id: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  avatarUrl: string | null;
  status: string;
  hasPassword: boolean;
}

describe('Shopfront Auth (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const testEmail = `e2e.shopfront.${uniqueSuffix}@aemi.vn`;
  const unverifiedEmail = `e2e.unverified.${uniqueSuffix}@aemi.vn`;
  const initialPassword = 'InitialPass@2026';
  const updatedPassword = 'UpdatedPass@2026';

  const stubGoogleVerifier: GoogleTokenVerifierPort = {
    verifyIdToken(idToken: string): Promise<GoogleTokenClaims> {
      if (idToken === 'valid-google-token') {
        return Promise.resolve({
          sub: `google-sub-${uniqueSuffix}`,
          email: testEmail,
          emailVerified: true,
          name: 'E2E Google User',
          picture: 'https://example.com/avatar.png',
        });
      }
      if (idToken === 'unverified-google-token') {
        return Promise.resolve({
          sub: `google-sub-unverified-${uniqueSuffix}`,
          email: unverifiedEmail,
          emailVerified: false,
          name: 'Unverified User',
          picture: null,
        });
      }
      return Promise.reject(new Error('Invalid Google ID token'));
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

    dataSource = moduleFixture.get(DataSource);
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.query('DELETE FROM "users" WHERE "email" = ANY($1)', [
        [testEmail, unverifiedEmail],
      ]);
    }
    await app?.close();
  });

  it('Global Guard blocks unauthenticated and invalid-token requests to /me with 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/shopfront/auth/me').expect(401);

    await request(app.getHttpServer())
      .get('/api/v1/shopfront/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token')
      .expect(401);
  });

  it('POST /api/v1/shopfront/auth/google rejects unverified email with 401', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/shopfront/auth/google')
      .send({ idToken: 'unverified-google-token' })
      .expect(401);
  });

  it('completes full Shopfront Auth lifecycle (Google login -> /me -> set/change password -> login -> refresh rotation/reuse -> logout)', async () => {
    // 1. Google login (auto-signup)
    const googleRes = await request(app.getHttpServer())
      .post('/api/v1/shopfront/auth/google')
      .send({ idToken: 'valid-google-token' })
      .expect(200);

    const googleBody = googleRes.body as AuthResponseBody;
    expect(googleBody.accessToken).toEqual(expect.any(String));
    expect(googleBody.refreshToken).toEqual(expect.any(String));
    expect(googleBody.expiresIn).toBeGreaterThan(0);
    expect(googleBody.user).toMatchObject({
      email: testEmail,
      displayName: 'E2E Google User',
      avatarUrl: 'https://example.com/avatar.png',
    });

    // 2. GET /me with Bearer accessToken (hasPassword should be false)
    const meBeforePasswordRes = await request(app.getHttpServer())
      .get('/api/v1/shopfront/auth/me')
      .set('Authorization', `Bearer ${googleBody.accessToken}`)
      .expect(200);

    const meBeforePassword = meBeforePasswordRes.body as CurrentUserBody;
    expect(meBeforePassword).toMatchObject({
      id: googleBody.user.id,
      email: testEmail,
      emailVerified: true,
      status: 'ACTIVE',
      hasPassword: false,
    });

    // 3. PUT /password (first-time set password without currentPassword)
    await request(app.getHttpServer())
      .put('/api/v1/shopfront/auth/password')
      .set('Authorization', `Bearer ${googleBody.accessToken}`)
      .send({ newPassword: initialPassword })
      .expect(204);

    const meAfterPasswordRes = await request(app.getHttpServer())
      .get('/api/v1/shopfront/auth/me')
      .set('Authorization', `Bearer ${googleBody.accessToken}`)
      .expect(200);
    expect((meAfterPasswordRes.body as CurrentUserBody).hasPassword).toBe(true);

    // 4. POST /login (wrong password -> 401, valid password -> 200)
    await request(app.getHttpServer())
      .post('/api/v1/shopfront/auth/login')
      .send({ email: testEmail, password: 'WrongPassword@123' })
      .expect(401);

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/shopfront/auth/login')
      .send({ email: testEmail, password: initialPassword })
      .expect(200);

    const loginBody = loginRes.body as AuthResponseBody;
    expect(loginBody.accessToken).toEqual(expect.any(String));
    expect(loginBody.refreshToken).toEqual(expect.any(String));

    // 5. PUT /password (change existing password: missing currentPassword -> 400, valid -> 204)
    await request(app.getHttpServer())
      .put('/api/v1/shopfront/auth/password')
      .set('Authorization', `Bearer ${loginBody.accessToken}`)
      .send({ newPassword: updatedPassword })
      .expect(400);

    await request(app.getHttpServer())
      .put('/api/v1/shopfront/auth/password')
      .set('Authorization', `Bearer ${loginBody.accessToken}`)
      .send({ currentPassword: initialPassword, newPassword: updatedPassword })
      .expect(204);

    // Login with updated password
    const loginUpdatedRes = await request(app.getHttpServer())
      .post('/api/v1/shopfront/auth/login')
      .send({ email: testEmail, password: updatedPassword })
      .expect(200);

    const firstTokenPair = loginUpdatedRes.body as AuthResponseBody;

    // 6. POST /refresh (rotation + reuse detection revoking family)
    const refreshedRes = await request(app.getHttpServer())
      .post('/api/v1/shopfront/auth/refresh')
      .send({ refreshToken: firstTokenPair.refreshToken })
      .expect(200);

    const rotatedTokenPair = refreshedRes.body as AuthResponseBody;
    expect(rotatedTokenPair.refreshToken).not.toBe(firstTokenPair.refreshToken);

    // Reuse of old refreshToken -> 401 and revokes family
    await request(app.getHttpServer())
      .post('/api/v1/shopfront/auth/refresh')
      .send({ refreshToken: firstTokenPair.refreshToken })
      .expect(401);

    // Rotated token in the same family is now also revoked -> 401
    await request(app.getHttpServer())
      .post('/api/v1/shopfront/auth/refresh')
      .send({ refreshToken: rotatedTokenPair.refreshToken })
      .expect(401);

    // 7. POST /logout revokes current session
    const freshLoginRes = await request(app.getHttpServer())
      .post('/api/v1/shopfront/auth/login')
      .send({ email: testEmail, password: updatedPassword })
      .expect(200);
    const freshPair = freshLoginRes.body as AuthResponseBody;

    await request(app.getHttpServer())
      .post('/api/v1/shopfront/auth/logout')
      .set('Authorization', `Bearer ${freshPair.accessToken}`)
      .send({ refreshToken: freshPair.refreshToken })
      .expect(204);

    await request(app.getHttpServer())
      .post('/api/v1/shopfront/auth/refresh')
      .send({ refreshToken: freshPair.refreshToken })
      .expect(401);
  });
});
