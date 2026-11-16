import { Injectable } from '@nestjs/common';
import { PrismaService } from '../services/prisma.service.js';
import { BaseRepository } from './base.repository.js';
import { getProductIncludes } from './product.includes.js';

/** Sản phẩm yêu thích lưu ở `User.wishlistProductIds` (mới nhất đứng đầu). */
@Injectable()
export class WishlistRepository extends BaseRepository {
  constructor(protected readonly prisma: PrismaService) {
    super(prisma);
  }

  private async productIds(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { wishlistProductIds: true },
    });
    return user?.wishlistProductIds ?? [];
  }

  private async items(userId: number, ids: number[]) {
    const products = ids.length
      ? await this.prisma.product.findMany({
          where: { id: { in: ids } },
          include: getProductIncludes(),
        })
      : [];
    const byId = new Map(products.map((p) => [p.id, p]));
    return ids.flatMap((productId) => {
      const product = byId.get(productId);
      return product ? [{ id: productId, userId, productId, product }] : [];
    });
  }

  async findAllByUser(userId: number) {
    return this.items(userId, await this.productIds(userId));
  }

  async findOne(userId: number, productId: number) {
    const ids = await this.productIds(userId);
    return ids.includes(productId)
      ? ((await this.items(userId, [productId]))[0] ?? null)
      : null;
  }

  async add(userId: number, productId: number) {
    await this.prisma.$executeRaw`
      UPDATE "User" SET "wishlistProductIds" = array_prepend(${productId}::int, "wishlistProductIds")
       WHERE "id" = ${userId} AND NOT (${productId}::int = ANY("wishlistProductIds"))`;
    return (await this.items(userId, [productId]))[0];
  }

  async remove(userId: number, productId: number) {
    const count = await this.prisma.$executeRaw`
      UPDATE "User" SET "wishlistProductIds" = array_remove("wishlistProductIds", ${productId}::int)
       WHERE "id" = ${userId} AND ${productId}::int = ANY("wishlistProductIds")`;
    return { count };
  }
}
