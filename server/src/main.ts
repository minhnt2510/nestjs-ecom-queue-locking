import 'dotenv/config';
import http from 'node:http';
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
  // Header bảo mật cơ bản (không thêm thư viện): không lộ Express, chặn đoán kiểu file,
  // chặn nhúng trang vào iframe của site khác, không gửi URL đầy đủ sang site khác.
  app.disable('x-powered-by');
  app.use(
    (
      _req: unknown,
      res: { setHeader(name: string, value: string): void },
      next: () => void,
    ) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      next();
    },
  );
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

  // Swagger chỉ mở ở môi trường dev; bản production cần bật rõ bằng SWAGGER_ENABLED=true (vd. khi demo).
  if (
    configService.get('NODE_ENV') !== 'production' ||
    process.env.SWAGGER_ENABLED === 'true'
  ) {
    const document = SwaggerModule.createDocument(app, buildSwaggerConfig());
    document.openapi = '3.1.0';
    SwaggerModule.setup('swagger', app, document);
  }

  await app.listen(configService.get('PORT'));

  // Bridge port 5000 cho Google OAuth callback nếu Google Console đăng ký callback theo cấu hình zchat
  try {
    const bridge = http.createServer((req, res) => {
      const target = `http://localhost:3000${req.url}`;
      res.writeHead(302, { Location: target });
      res.end();
    });
    bridge.on('error', (err: any) => {
      console.warn('OAuth port 5000 bridge not available:', err.message);
    });
    bridge.listen(5000, () => {
      console.log(
        'Google OAuth callback bridge running on http://localhost:5000',
      );
    });
  } catch (err: any) {
    console.warn('Could not start OAuth bridge on port 5000:', err.message);
  }
}
void bootstrap();
