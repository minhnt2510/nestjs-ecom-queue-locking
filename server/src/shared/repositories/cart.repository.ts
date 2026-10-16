import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { BaseRepository } from './base.repository.js';

const cartItemInclude = {
  sku: {
    include: {
      product: {
        include: {
          createdBy: { select: { id: true, name: true, shopName: true } },
          translations: {
            where: { deletedAt: null },
            include: { language: true },
          },
          brand: {
            include: { translations: { where: { deletedAt: null } } },
          },
        },
      },
    },
  },
} satisfies Prisma.CartItemInclude;

export type CartItemWithRelations = Prisma.CartItemGetPayload<{
  include: typeof cartItemInclude;
}>;

@Injectable()
export class CartRepository extends BaseRepository {
  async findByUserId(userId: number) {
    return this.prisma.cartItem.findMany({
      where: { userId },
      include: cartItemInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByIdForUser(id: number, userId: number) {
    return this.prisma.cartItem.findFirst({
      where: { id, userId },
      include: cartItemInclude,
    });
  }

  async findBySku(userId: number, skuId: number) {
    return this.prisma.cartItem.findUnique({
      where: { userId_skuId: { userId, skuId } },
    });
  }

  async findSkuById(skuId: number) {
    return this.prisma.sKU.findFirst({
      where: { id: skuId, deletedAt: null, product: { deletedAt: null } },
    });
  }

  async upsertItem(userId: number, skuId: number, quantity: number, refPostId?: number) {
    // GĐ7.6: chỉ nhận ref là bài đăng của chính shop bán SKU (tránh gán nhầm bài của shop khác).
    let ref: number | undefined;
    if (refPostId) {
      const ok = await this.prisma.sellerPost.count({
        where: { id: refPostId, deletedAt: null, seller: { createdProducts: { some: { skus: { some: { id: skuId } } } } } },
      });
      if (ok) ref = refPostId;
    }
    return this.prisma.cartItem.upsert({
      where: { userId_skuId: { userId, skuId } },
      create: { userId, skuId, quantity, refPostId: ref ?? null },
      update: { quantity: { increment: quantity }, ...(ref ? { refPostId: ref } : {}) },
    });
  }

  /** GĐ7.8: +1 lượt thêm giỏ của sản phẩm trong ngày (khớp ProductView.date). */
  async countCartAdd(productId: number) {
    const now = new Date();
    const date = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())); // cùng cách tính với AnalyticsService.todayKey
    await this.prisma.productView.upsert({
      where: { productId_date: { productId, date } },
      update: { cartAdds: { increment: 1 } },
      create: { productId, date, views: 0, cartAdds: 1 },
    });
  }

  async updateQuantity(id: number, userId: number, quantity: number) {
    return this.prisma.cartItem.update({
      where: { id },
      data: { quantity },
    });
  }

  async remove(id: number, userId: number) {
    return this.prisma.cartItem.deleteMany({ where: { id, userId } });
  }
}
