import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';

const cartItemInclude = {
  sku: {
    include: {
      product: {
        include: {
          seller: {
            select: { id: true, name: true, shop: { select: { name: true } } },
          },
          brand: true,
        },
      },
    },
  },
} satisfies Prisma.CartItemInclude;

export type CartItemWithRelations = Prisma.CartItemGetPayload<{
  include: typeof cartItemInclude;
}>;

@Injectable()
export class CartRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByUserId(userId: number) {
    return this.prisma.cartItem.findMany({
      where: { userId },
      include: cartItemInclude,
      orderBy: { id: 'asc' },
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

  /** Shop của người dùng = chính tài khoản đó (không còn tài khoản phụ). */
  private ownShopIds(userId: number) {
    return [userId];
  }

  /** Chống tự mua: SKU thuộc shop của chính người dùng? */
  async isOwnShopSku(userId: number, skuId: number) {
    const shopIds = this.ownShopIds(userId);
    return (
      (await this.prisma.sKU.count({
        where: { id: skuId, product: { sellerId: { in: shopIds } } },
      })) > 0
    );
  }

  /** Chống tự mua: giỏ (hoặc các dòng được chọn) có sản phẩm của shop mình? */
  async hasOwnShopItems(userId: number, cartItemIds?: number[]) {
    const shopIds = this.ownShopIds(userId);
    const count = await this.prisma.cartItem.count({
      where: {
        userId,
        ...(cartItemIds?.length ? { id: { in: cartItemIds } } : {}),
        sku: { product: { sellerId: { in: shopIds } } },
      },
    });
    return count > 0;
  }

  async findSkuById(skuId: number) {
    return this.prisma.sKU.findFirst({
      where: { id: skuId, deletedAt: null, product: { deletedAt: null } },
    });
  }

  /** `_refPostId` (bài đăng dẫn tới) không còn được lưu. */
  async upsertItem(
    userId: number,
    skuId: number,
    quantity: number,
    _refPostId?: number,
  ) {
    return this.prisma.cartItem.upsert({
      where: { userId_skuId: { userId, skuId } },
      create: { userId, skuId, quantity },
      update: { quantity: { increment: quantity } },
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
