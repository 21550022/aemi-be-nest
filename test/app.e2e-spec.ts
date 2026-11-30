import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { setupSwagger } from '../src/config/swagger.config.js';

describe('P0 Core Infrastructure (e2e)', () => {
  let app: INestApplication<App>;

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
    setupSwagger(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('GET /health returns 200', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /health/ready returns 200 when database is reachable', async () => {
    const res = await request(app.getHttpServer()).get('/health/ready').expect(200);
    expect(res.body).toEqual({
      status: 'ok',
      database: 'up',
    });
  });

  it('GET /docs-json returns OpenAPI 3.0.0 spec', async () => {
    const res = await request(app.getHttpServer()).get('/docs-json').expect(200);
    const body = res.body as { openapi: string; info: { title: string } };
    expect(body.openapi).toMatch(/^3\./);
    expect(body.info.title).toBe('Aemi API');
  });

  it('GET /docs-json/shopfront returns OpenAPI 3.x spec with bearerAuth', async () => {
    const res = await request(app.getHttpServer()).get('/docs-json/shopfront').expect(200);
    const body = res.body as {
      openapi: string;
      info: { title: string };
      components?: {
        securitySchemes?: Record<string, { type?: string; scheme?: string }>;
      };
      paths?: Record<string, unknown>;
    };
    expect(body.openapi).toMatch(/^3\./);
    expect(body.info.title).toBe('Aemi Shopfront API');
    expect(body.components?.securitySchemes?.bearer).toMatchObject({
      type: 'http',
      scheme: 'bearer',
    });
    expect(Object.keys(body.paths ?? {}).every(path => path.startsWith('/api/v1/shopfront'))).toBe(
      true,
    );
  });
});
