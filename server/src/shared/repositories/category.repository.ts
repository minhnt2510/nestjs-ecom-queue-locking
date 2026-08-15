import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { BaseRepository } from './base.repository.js';

@Injectable()
export class CategoryRepository extends BaseRepository {
  async findAll() {
    return this.prisma.category.findMany({
      where: { deletedAt: null },
      include: {
        translations: { where: { deletedAt: null } },
      },
      orderBy: { id: 'asc' },
    });
  }

  async findById(id: number) {
    return this.prisma.category.findFirst({
      where: { id, deletedAt: null },
      include: {
        translations: { where: { deletedAt: null } },
      },
    });
  }

  async create(data: Prisma.CategoryCreateInput) {
    return this.prisma.category.create({
      data,
      include: { translations: { where: { deletedAt: null } } },
    });
  }

  async update(id: number, data: Prisma.CategoryUpdateInput) {
    return this.prisma.category.update({
      where: { id },
      data,
      include: { translations: { where: { deletedAt: null } } },
    });
  }

  async softDelete(id: number, updatedById: number) {
    return this.prisma.category.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        updatedBy: { connect: { id: updatedById } },
      },
    });
  }
}
