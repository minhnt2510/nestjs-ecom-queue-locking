import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { BaseRepository } from './base.repository.js';

@Injectable()
export class BrandRepository extends BaseRepository {
  async findAll() {
    return this.prisma.brand.findMany({
      where: { deletedAt: null },
      include: {
        translations: { where: { deletedAt: null } },
      },
      orderBy: { id: 'asc' },
    });
  }

  async findById(id: number) {
    return this.prisma.brand.findFirst({
      where: { id, deletedAt: null },
      include: {
        translations: { where: { deletedAt: null } },
      },
    });
  }

  async create(data: Prisma.BrandCreateInput) {
    return this.prisma.brand.create({
      data,
      include: { translations: { where: { deletedAt: null } } },
    });
  }

  async update(id: number, data: Prisma.BrandUpdateInput) {
    return this.prisma.brand.update({
      where: { id },
      data,
      include: { translations: { where: { deletedAt: null } } },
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
