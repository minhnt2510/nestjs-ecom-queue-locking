import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { BaseRepository } from './base.repository.js';

@Injectable()
export class UserTranslationRepository extends BaseRepository {
  async findByUser(userId: number) {
    return this.prisma.userTranslation.findMany({
      where: { userId },
      include: { language: true },
    });
  }

  async findByUserAndLanguage(userId: number, languageId: number) {
    return this.prisma.userTranslation.findFirst({
      where: { userId, languageId },
    });
  }

  async upsert(
    userId: number,
    languageId: number,
    data: { address?: string; description?: string },
  ) {
    const existing = await this.findByUserAndLanguage(userId, languageId);

    if (existing) {
      return this.prisma.userTranslation.update({
        where: { id: existing.id },
        data,
      });
    }

    return this.prisma.userTranslation.create({
      data: { ...data, userId, languageId },
    });
  }
}
