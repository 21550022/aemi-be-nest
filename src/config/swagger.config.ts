import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/**
 * Thiet lap Swagger UI (/docs) va OpenAPI JSON (/docs-json) don gian cho giai doan P0.
 * Source: https://docs.nestjs.com/openapi/introduction
 */
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Aemi API')
    .setDescription('Aemi B2B Platform API')
    .setVersion('1.0.0')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, {
    jsonDocumentUrl: 'docs-json',
  });
}
