import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service.js';

@Injectable()
export class BrandTranslationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByBrand(brandId: number) {
    return this.prisma.brandTranslation.findMany({
      where: { brandId },
      include: { language: true },
    });
  }

  async findByBrandAndLanguage(brandId: number, languageId: number) {
    return this.prisma.brandTranslation.findFirst({
      where: { brandId, languageId },
    });
  }

  async upsert(
    brandId: number,
    languageId: number,
    data: { name: string; description: string },
  ) {
    const existing = await this.findByBrandAndLanguage(brandId, languageId);

    if (existing) {
      return this.prisma.brandTranslation.update({
        where: { id: existing.id },
        data,
      });
    }

    return this.prisma.brandTranslation.create({
      data: { ...data, brandId, languageId },
    });
  }
}
