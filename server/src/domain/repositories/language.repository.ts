import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';

@Injectable()
export class LanguageRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.language.findMany({
      where: { deletedAt: null },
      orderBy: { id: 'asc' },
    });
  }

  async findById(id: number) {
    return this.prisma.language.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async findActiveByCode(code: string) {
    return this.prisma.language.findFirst({
      where: { code, deletedAt: null },
    });
  }

  async create(data: Prisma.LanguageCreateInput) {
    return this.prisma.language.create({ data });
  }

  async update(id: number, data: Prisma.LanguageUpdateInput) {
    return this.prisma.language.update({ where: { id }, data });
  }

  async softDelete(id: number, updatedById: number) {
    return this.prisma.language.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        updatedBy: { connect: { id: updatedById } },
      },
    });
  }
}
