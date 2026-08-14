import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { ConfigService } from './shared/config/config.service.js';
import { CatchEverythingFilter } from './shared/filters/catch-everything.filter.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  app.enableShutdownHooks();
  app.enableCors({
    origin: configService.get('FRONTEND_URL'),
    credentials: true,
  });
  app.useGlobalFilters(new CatchEverythingFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Khoa Luan Tot Nghiep API')
    .setDescription('API docs - NestJS + Prisma')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('swagger', app, document);

  await app.listen(configService.get('PORT'));
}
void bootstrap();
