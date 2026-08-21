import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, OrderStatus } from '../../../generated/prisma/client.js';
import { ROLES } from '../constants/role.constants.js';
import { MessageService } from '../messages/index.js';
import { PrismaService } from '../services/prisma.service.js';
import { BaseRepository } from './base.repository.js';

const orderInclude = {
  snapshots: true,
} satisfies Prisma.OrderInclude;

/** Luồng trạng thái hợp lệ — chuyển tiếp chỉ được đi theo mũi tên. */
const STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  PENDING_CONFIRMATION: ['PENDING_PICKUP', 'CANCELLED'],
  PENDING_PICKUP: ['PENDING_DELIVERY', 'CANCELLED'],
  PENDING_DELIVERY: ['DELIVERED', 'RETURNED'],
  DELIVERED: ['RETURNED'],
  RETURNED: [],
  CANCELLED: [],
};

const isOrderStatus = (value: string): value is OrderStatus =>
  value in STATUS_FLOW;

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

  /**
   * Đơn hàng theo góc nhìn quản lý:
   *  - ADMIN: tất cả đơn
   *  - SELLER: đơn shop sở hữu TOÀN BỘ sản phẩm — khớp với assertManageAccess
   *    (đơn đa shop không thao tác được nên không hiện trong danh sách)
   */
  async findAllManage(userId: number, roleName: string) {
    const where: Prisma.OrderWhereInput = {
      deletedAt: null,
      ...(roleName === ROLES.ADMIN
        ? {}
        : {
            snapshots: {
              every: { sku: { product: { createdById: userId } } },
            },
          }),
    };
    return this.prisma.order.findMany({
      where,
      include: { ...orderInclude, user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Kiểm tra quyền truy cập đơn hàng trong góc nhìn quản lý. */
  private async assertManageAccess(
    tx: Prisma.TransactionClient,
    orderId: number,
    userId: number,
    roleName: string,
  ) {
    const order = await tx.order.findFirst({
      where: { id: orderId, deletedAt: null },
      include: {
        snapshots: {
          select: { sku: { select: { product: { select: { createdById: true } } } } },
        },
      },
    });
    if (!order) {
      throw new NotFoundException(this.messageService.t('orderNotFound'));
    }
    if (roleName !== ROLES.ADMIN) {
      const ownsAll = order.snapshots.every(
        (s) => s.sku.product.createdById === userId,
      );
      if (!ownsAll) {
        throw new ForbiddenException(this.messageService.t('permissionDenied'));
      }
    }
    return order;
  }

  async updateStatus(
    orderId: number,
    nextStatus: string,
    userId: number,
    roleName: string,
  ) {
    if (!isOrderStatus(nextStatus)) {
      throw new BadRequestException(this.messageService.t('invalidOrderStatus'));
    }
    return this.prisma.$transaction(async (tx) => {
      const order = await this.assertManageAccess(tx, orderId, userId, roleName);
      const allowed = STATUS_FLOW[order.status as OrderStatus] ?? [];
      if (!allowed.includes(nextStatus)) {
        throw new BadRequestException(
          this.messageService.t('invalidOrderTransition'),
        );
      }

      const updated = await tx.order.update({
        where: { id: orderId },
        data: { status: nextStatus, updatedById: userId },
        include: orderInclude,
      });

      // Hoàn kho khi hủy / trả hàng
      if (nextStatus === 'CANCELLED' || nextStatus === 'RETURNED') {
        const snapshots = await tx.productSKUSnapshot.findMany({
          where: { orderId },
        });
        for (const snap of snapshots) {
          await tx.sKU.update({
            where: { id: snap.skuId },
            data: { stock: { increment: snap.quantity } },
          });
        }
      }

      return updated;
    });
  }

  async createOrder(
    userId: number,
    cartItemIds?: number[],
    shipping?: {
      shippingName?: string;
      shippingPhone?: string;
      shippingAddress?: string;
    },
  ) {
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
          shippingName: shipping?.shippingName ?? null,
          shippingPhone: shipping?.shippingPhone ?? null,
          shippingAddress: shipping?.shippingAddress ?? null,
          snapshots: {
            create: items.map((item) => ({
              productName: item.sku.product.translations[0]?.name ?? '',
              price: item.sku.price,
              images: item.sku.images as Prisma.InputJsonValue,
              skuValue: item.sku.value,
              quantity: item.quantity,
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

      const updated = await tx.order.update({
        where: { id },
        data: { status: 'CANCELLED' },
        include: orderInclude,
      });

      // Hoàn kho
      for (const snap of order.snapshots) {
        await tx.sKU.update({
          where: { id: snap.skuId },
          data: { stock: { increment: snap.quantity } },
        });
      }

      return updated;
    });
  }
}
