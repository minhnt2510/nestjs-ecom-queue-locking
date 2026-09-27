/**
 * Script: Export openapi.json from built NestJS dist.
 * Usage: node scripts/export-openapi.mjs
 */
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function exportOpenApi() {
  const { AppModule } = await import('../dist/src/app.module.js');
  const { buildSwaggerConfig } = await import('../dist/src/shared/swagger/swagger-config.js');

  const app = await NestFactory.create(AppModule, { logger: false });
  const document = SwaggerModule.createDocument(app, buildSwaggerConfig());
  // Zod 4 emits JSON Schema null unions, which require OpenAPI 3.1.
  document.openapi = '3.1.0';
  const outPath = join(__dirname, '..', 'openapi.json');
  writeFileSync(outPath, JSON.stringify(document, null, 2), 'utf-8');
  console.log(`✅ openapi.json exported to: ${outPath}`);
  await app.close();
}

void exportOpenApi();
