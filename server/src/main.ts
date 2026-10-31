import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import { join } from 'path';
import { AppModule } from './app.module.js';
import { ConfigService } from './shared/config/config.service.js';
import { buildSwaggerConfig } from './shared/swagger/swagger-config.js';
import { CatchEverythingFilter } from './shared/filters/catch-everything.filter.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const configService = app.get(ConfigService);
  app.enableShutdownHooks();
  // Chạy sau reverse proxy (Caddy, Cloudflare Tunnel): TRUST_PROXY = số tầng proxy, để req.ip là IP thật
  // của người dùng (giới hạn đăng nhập theo IP, IP gửi VNPAY) thay vì IP của proxy.
  const trustProxy = Number(process.env.TRUST_PROXY ?? 0);
  if (trustProxy > 0) app.set('trust proxy', trustProxy);
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/uploads/' });
  // FRONTEND_URL là origin chính (dùng cho OAuth callback); CORS_ORIGINS bổ sung
  // các origin phục vụ bản build (vd: vite preview 4173, domain deploy).
  const frontendUrl = configService.get('FRONTEND_URL');
  const extraOrigins = (configService.get('CORS_ORIGINS') ?? '')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);
  app.enableCors({
    origin: [frontendUrl, ...extraOrigins],
    credentials: true,
  });
  app.useGlobalFilters(new CatchEverythingFilter());

  const document = SwaggerModule.createDocument(app, buildSwaggerConfig());
  document.openapi = '3.1.0';
  SwaggerModule.setup('swagger', app, document);

  await app.listen(configService.get('PORT'));
}
void bootstrap();
