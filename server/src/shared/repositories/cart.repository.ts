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

  async upsertItem(userId: number, skuId: number, quantity: number) {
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
