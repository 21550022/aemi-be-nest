import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/**
 * Thiet lap Swagger UI (/docs, /docs/shopfront) va OpenAPI JSON (/docs-json, /docs-json/shopfront).
 * Source: https://docs.nestjs.com/openapi/introduction
 */
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Aemi API')
    .setDescription('Aemi B2B Platform API')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, {
    jsonDocumentUrl: 'docs-json',
  });

  const shopfrontConfig = new DocumentBuilder()
    .setTitle('Aemi Shopfront API')
    .setDescription('Aemi B2B Platform - Shopfront API')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();

  const shopfrontDocument = SwaggerModule.createDocument(app, shopfrontConfig);
  shopfrontDocument.paths = Object.fromEntries(
    Object.entries(shopfrontDocument.paths).filter(([path]) =>
      path.startsWith('/api/v1/shopfront'),
    ),
  );

  SwaggerModule.setup('docs/shopfront', app, shopfrontDocument, {
    jsonDocumentUrl: 'docs-json/shopfront',
  });
}
