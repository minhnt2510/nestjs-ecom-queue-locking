import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { getCurrentLang } from '../../core/i18n/language-context.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';

@Injectable()
export class BrandRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.brand.findMany({
      where: { deletedAt: null },
      include: {
        translations: {
          where: { deletedAt: null, language: { code: getCurrentLang() } },
        },
      },
      orderBy: { id: 'asc' },
    });
  }

  async findById(id: number) {
    return this.prisma.brand.findFirst({
      where: { id, deletedAt: null },
      include: {
        translations: {
          where: { deletedAt: null, language: { code: getCurrentLang() } },
        },
      },
    });
  }

  async create(data: Prisma.BrandCreateInput) {
    return this.prisma.brand.create({
      data,
      include: {
        translations: {
          where: { deletedAt: null, language: { code: getCurrentLang() } },
        },
      },
    });
  }

  async update(id: number, data: Prisma.BrandUpdateInput) {
    return this.prisma.brand.update({
      where: { id },
      data,
      include: {
        translations: {
          where: { deletedAt: null, language: { code: getCurrentLang() } },
        },
      },
    });
  }

  async softDelete(id: number, updatedById: number) {
    return this.prisma.brand.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        updatedBy: { connect: { id: updatedById } },
      },
    });
  }
}
