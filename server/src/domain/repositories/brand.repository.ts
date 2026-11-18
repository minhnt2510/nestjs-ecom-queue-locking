import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';

@Injectable()
export class BrandRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.brand.findMany({ orderBy: { id: 'asc' } });
  }

  findById(id: number) {
    return this.prisma.brand.findUnique({ where: { id } });
  }

  create(data: Prisma.BrandCreateInput) {
    return this.prisma.brand.create({ data });
  }

  update(id: number, data: Prisma.BrandUpdateInput) {
    return this.prisma.brand.update({ where: { id }, data });
  }

  async inUse(id: number) {
    return (await this.prisma.product.count({ where: { brandId: id } })) > 0;
  }

  delete(id: number) {
    return this.prisma.brand.delete({ where: { id } });
  }
}
