import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { MessageService } from '../messages/index.js';
import { PrismaService } from '../services/prisma.service.js';
import { BaseRepository } from './base.repository.js';

const orderInclude = {
  snapshots: true,
} satisfies Prisma.OrderInclude;

@Injectable()
export class OrderRepository extends BaseRepository {
  constructor(
    protected readonly prisma: PrismaService,
    private readonly messageService: MessageService,
  ) {
    super(prisma);
  }

  async findByUserId(userId: number) {
    return this.prisma.order.findMany({
      where: { userId, deletedAt: null },
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByIdForUser(id: number, userId: number) {
    return this.prisma.order.findFirst({
      where: { id, userId, deletedAt: null },
      include: orderInclude,
    });
  }

  async createOrder(userId: number, cartItemIds?: number[]) {
    return this.prisma.$transaction(async (tx) => {
      const items = await tx.cartItem.findMany({
        where: {
          userId,
          ...(cartItemIds ? { id: { in: cartItemIds } } : {}),
        },
        include: {
          sku: {
            include: {
              product: {
                include: {
                  translations: {
                    where: { deletedAt: null },
                    include: { language: true },
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      });

      if (items.length === 0) {
        throw new BadRequestException(this.messageService.t('cartEmpty'));
      }
      if (cartItemIds && items.length !== cartItemIds.length) {
        throw new BadRequestException(this.messageService.t('cartItemNotFound'));
      }

      const totalBySku = new Map<number, { quantity: number; stock: number }>();
      for (const item of items) {
        const current = totalBySku.get(item.skuId);
        const next = (current?.quantity ?? 0) + item.quantity;
        totalBySku.set(item.skuId, { quantity: next, stock: item.sku.stock });
      }
      for (const { quantity, stock } of totalBySku.values()) {
        if (quantity > stock) {
          throw new BadRequestException(this.messageService.t('insufficientStock'));
        }
      }

      const order = await tx.order.create({
        data: {
          user: { connect: { id: userId } },
          status: 'PENDING_CONFIRMATION',
          snapshots: {
            create: items.map((item) => ({
              productName: item.sku.product.translations[0]?.name ?? '',
              price: item.sku.price,
              images: item.sku.images as Prisma.InputJsonValue,
              skuValue: item.sku.value,
              skuId: item.skuId,
            })),
          },
        },
      });

      for (const item of items) {
        await tx.sKU.update({
          where: { id: item.skuId },
          data: { stock: { decrement: item.quantity } },
        });
      }

      await tx.cartItem.deleteMany({
        where: { id: { in: items.map((i) => i.id) } },
      });

      return tx.order.findFirst({
        where: { id: order.id },
        include: orderInclude,
      });
    });
  }

  async cancelOrder(id: number, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id, userId, deletedAt: null },
        include: orderInclude,
      });

      if (!order) {
        throw new BadRequestException(this.messageService.t('orderNotFound'));
      }
      if (
        order.status !== 'PENDING_CONFIRMATION' &&
        order.status !== 'PENDING_PICKUP'
      ) {
        throw new BadRequestException(this.messageService.t('cannotCancelOrder'));
      }

      return tx.order.update({
        where: { id },
        data: { status: 'CANCELLED' },
        include: orderInclude,
      });
    });
  }
}
