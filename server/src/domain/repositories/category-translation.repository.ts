import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service.js';

@Injectable()
export class CategoryTranslationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByCategory(categoryId: number) {
    return this.prisma.categoryTranslation.findMany({
      where: { categoryId },
      include: { language: true },
    });
  }

  async findByCategoryAndLanguage(categoryId: number, languageId: number) {
    return this.prisma.categoryTranslation.findFirst({
      where: { categoryId, languageId },
    });
  }

  async upsert(
    categoryId: number,
    languageId: number,
    data: { name: string; description: string },
  ) {
    const existing = await this.findByCategoryAndLanguage(
      categoryId,
      languageId,
    );

    if (existing) {
      return this.prisma.categoryTranslation.update({
        where: { id: existing.id },
        data,
      });
    }

    return this.prisma.categoryTranslation.create({
      data: { ...data, categoryId, languageId },
    });
  }
}
