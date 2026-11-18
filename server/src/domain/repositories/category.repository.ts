import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';

@Injectable()
export class CategoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.category.findMany({ orderBy: { id: 'asc' } });
  }

  findById(id: number) {
    return this.prisma.category.findUnique({ where: { id } });
  }

  create(data: Prisma.CategoryCreateInput) {
    return this.prisma.category.create({ data });
  }

  update(id: number, data: Prisma.CategoryUpdateInput) {
    return this.prisma.category.update({ where: { id }, data });
  }

  /** Còn danh mục con hoặc sản phẩm (kể cả đã xóa mềm, vì đơn cũ vẫn tham chiếu) gắn danh mục. */
  async inUse(id: number) {
    const [children, products] = await Promise.all([
      this.prisma.category.count({ where: { parentId: id } }),
      this.prisma.product.count({ where: { categoryIds: { has: id } } }),
    ]);
    return children + products > 0;
  }

  delete(id: number) {
    return this.prisma.category.delete({ where: { id } });
  }
}
