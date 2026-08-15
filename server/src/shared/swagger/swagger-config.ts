import { DocumentBuilder } from '@nestjs/swagger';

export function buildSwaggerConfig() {
  return new DocumentBuilder()
    .setTitle('Khoa Luan Tot Nghiep API')
    .setDescription('API docs - NestJS + Prisma')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
}
