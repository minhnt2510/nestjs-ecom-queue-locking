import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { IsPublic } from './shared/decorators/is-public.decorator.js';
import { PrismaService } from './shared/services/prisma.service.js';

/**
 * Kiểm tra sống cho dịch vụ theo dõi (UptimeRobot...): GET /health (qua Caddy: /api/health).
 * Trả 200 khi server chạy và database trả lời được; 503 khi database không kết nối được.
 */
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @IsPublic()
  @Get()
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException({
        status: 'error',
        database: 'down',
      });
    }
    return { status: 'ok', database: 'ok', time: new Date().toISOString() };
  }
}
