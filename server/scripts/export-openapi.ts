/**
 * Script: Export openapi.json from NestJS app without starting HTTP server.
 * Usage: npx ts-node --esm scripts/export-openapi.ts
 */
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { writeFileSync } from 'fs';
import { join } from 'path';
import { AppModule } from '../src/app.module.js';
import { buildSwaggerConfig } from '../src/shared/swagger/swagger-config.js';

async function exportOpenApi() {
  const app = await NestFactory.create(AppModule, { logger: false });
  const document = SwaggerModule.createDocument(app, buildSwaggerConfig());
  const outPath = join(process.cwd(), 'openapi.json');
  writeFileSync(outPath, JSON.stringify(document, null, 2), 'utf-8');
  console.log(`✅ openapi.json exported to: ${outPath}`);
  await app.close();
}

void exportOpenApi();
