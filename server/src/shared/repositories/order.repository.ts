import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, OrderStatus, Promotion, ActorType } from '../../../generated/prisma/client.js';
import { ROLES } from '../constants/role.constants.js';
import { MessageService } from '../messages/index.js';
import { PrismaService } from '../services/prisma.service.js';
import { BaseRepository } from './base.repository.js';
import { PromotionRepository } from './promotion.repository.js';

const orderInclude = {
  snapshots: true,
  history: {
    orderBy: { createdAt: 'desc' },
  },
  createdBy: {
    select: {
      id: true,
      shopName: true,
      avatar: true,
      shopSetting: {
        select: {
          logo: true,
          vacationMode: true,
        },
      },
    },
  },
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
    private readonly promotionRepository: PromotionRepository,
  ) {
    super(prisma);
  }

  async findByUserId(userId: number, status?: string) {
    if (status && !isOrderStatus(status)) {
      throw new BadRequestException(this.messageService.t('invalidOrderStatus'));
    }
    return this.prisma.order.findMany({
      where: { userId, deletedAt: null, ...(status ? { status: status as OrderStatus } : {}) },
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
            OR: [
              { createdById: userId },
              {
                snapshots: {
                  every: { sku: { product: { createdById: userId } } },
                },
              },
            ],
          }),
    };
    return this.prisma.order.findMany({
      where,
      include: { ...orderInclude, user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOneManage(id: number, userId: number, roleName: string) {
    const where: Prisma.OrderWhereInput = {
      id,
      deletedAt: null,
      ...(roleName === ROLES.ADMIN
        ? {}
        : {
            OR: [
              { createdById: userId },
              {
                snapshots: {
                  every: { sku: { product: { createdById: userId } } },
                },
              },
            ],
          }),
    };
    return this.prisma.order.findFirst({
      where,
      include: { ...orderInclude, user: { select: { id: true, name: true, email: true } } },
    });
  }

  async findStatusById(id: number) {
    return this.prisma.order.findUnique({ where: { id }, select: { status: true } });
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
      const ownsAll =
        order.createdById === userId ||
        order.snapshots.every(
          (s) => s.sku.product.createdById === userId,
        );
      if (!ownsAll) {
        throw new ForbiddenException(this.messageService.t('permissionDenied'));
      }
    }
    return order;
  }

  async updateOrderNote(orderId: number, sellerNote: string | null | undefined, shopId: number, roleName: string) {
    await this.assertManageAccess(this.prisma, orderId, shopId, roleName);

    return this.prisma.order.update({
      where: { id: orderId },
      data: { sellerNote, updatedById: shopId },
      include: orderInclude,
    });
  }

  async updateStatus(
    orderId: number,
    nextStatus: string,
    userId: number,
    roleName: string,
    reason?: string,
    note?: string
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

      // Record Order History
      let actorType: ActorType = ActorType.SELLER;
      if (roleName === ROLES.ADMIN) actorType = ActorType.SYSTEM;
      else if (roleName === ROLES.USER) actorType = ActorType.BUYER;
      
      await tx.orderHistory.create({
        data: {
          orderId,
          oldStatus: order.status as OrderStatus,
          newStatus: nextStatus as OrderStatus,
          actorType,
          actorId: userId,
          reason,
          note
        }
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
    voucherCode?: string,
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

      // Khuyến mãi DISCOUNT/FLASH_SALE theo sản phẩm đang hiệu lực
      const shopIds = new Set(
        items.map((i) => i.sku.product.createdById).filter((id): id is number => id != null),
      );

      // Check vacation mode
      const shopsOnVacation = await tx.shopSetting.findMany({
        where: { sellerId: { in: [...shopIds] }, vacationMode: true },
        select: { seller: { select: { shopName: true, name: true } } },
      });
      if (shopsOnVacation.length > 0) {
        throw new BadRequestException(
          `Cửa hàng ${shopsOnVacation[0].seller.shopName || shopsOnVacation[0].seller.name} đang trong chế độ tạm nghỉ, không thể đặt hàng.`
        );
      }
      const activePromotions = await this.promotionRepository.findActiveByShop(
        tx,
        [...shopIds],
      );
      // map productId → % giảm cao nhất (không cộng dồn nhiều khuyến mãi)
      const productDiscount = new Map<number, number>();
      for (const promo of activePromotions) {
        for (const link of promo.products) {
          const current = productDiscount.get(link.productId) ?? 0;
          if (promo.discountPercent > current) {
            productDiscount.set(link.productId, promo.discountPercent);
          }
        }
      }

      // VOUCHER áp dụng theo shop (áp lên giá sau khi đã giảm DISCOUNT/FLASH_SALE)
      let voucher: (Promotion & { products: Array<{ product: { createdById: number | null } }> }) | null = null;
      if (voucherCode) {
        voucher = await this.promotionRepository.findByCode(tx, voucherCode);
        if (!voucher) {
          throw new BadRequestException(this.messageService.t('promotionNotFound'));
        }
        if (!voucher.isActive) {
          throw new BadRequestException(this.messageService.t('promotionExpired'));
        }
        const now = new Date();
        if (
          (voucher.startAt && voucher.startAt > now) ||
          (voucher.endAt && voucher.endAt < now)
        ) {
          throw new BadRequestException(this.messageService.t('promotionExpired'));
        }
        if (voucher.maxUses != null && voucher.usedCount >= voucher.maxUses) {
          throw new BadRequestException(
            this.messageService.t('promotionUsageExceeded'),
          );
        }
        if (!voucher.createdById || !shopIds.has(voucher.createdById)) {
          throw new BadRequestException(
            this.messageService.t('promotionNotApplicable'),
          );
        }
      }

      const round2 = (n: number) => Math.round(n * 100) / 100;

      // Nhóm sản phẩm theo từng shop để tạo sub-order độc lập
      const itemsByShop = new Map<number | null, typeof items>();
      for (const item of items) {
        const shopId = item.sku.product.createdById ?? null;
        if (!itemsByShop.has(shopId)) {
          itemsByShop.set(shopId, []);
        }
        itemsByShop.get(shopId)!.push(item);
      }

      const createdOrders: Array<Awaited<ReturnType<typeof tx.order.create>>> = [];

      for (const [shopId, shopItems] of itemsByShop.entries()) {
        const shopSnapshotRows = shopItems.map((item) => {
          const percent = productDiscount.get(item.sku.productId) ?? 0;
          let unit = round2(item.sku.price * (1 - percent / 100));
          if (voucher && voucher.createdById === item.sku.product.createdById) {
            unit = round2(unit * (1 - voucher.discountPercent / 100));
          }
          return {
            productName: item.sku.product.translations[0]?.name ?? '',
            price: unit,
            discountAmount: round2((item.sku.price - unit) * item.quantity),
            images: item.sku.images as Prisma.InputJsonValue,
            skuValue: item.sku.value,
            quantity: item.quantity,
            skuId: item.skuId,
          };
        });

        const order = await tx.order.create({
          data: {
            userId,
            createdById: shopId ?? undefined,
            status: 'PENDING_CONFIRMATION',
            paymentMethod: 'COD',
            voucherCode: voucher?.createdById === shopId ? voucherCode : null,
            shippingName: shipping?.shippingName ?? null,
            shippingPhone: shipping?.shippingPhone ?? null,
            shippingAddress: shipping?.shippingAddress ?? null,
            snapshots: {
              create: shopSnapshotRows,
            },
            history: {
              create: {
                newStatus: 'PENDING_CONFIRMATION',
                actorType: ActorType.BUYER,
                actorId: userId,
                note: 'Khách hàng đặt đơn',
              },
            },
          },
        });
        createdOrders.push(order);
      }

      if (voucher) {
        await tx.promotion.update({
          where: { id: voucher.id },
          data: { usedCount: { increment: 1 } },
        });
      }

      for (const item of items) {
        await tx.sKU.update({
          where: { id: item.skuId },
          data: { stock: { decrement: item.quantity } },
        });
      }

      await tx.cartItem.deleteMany({
        where: { id: { in: items.map((i) => i.id) } },
      });

      return tx.order.findMany({
        where: { id: { in: createdOrders.map((o) => o.id) } },
        include: orderInclude,
        orderBy: { id: 'asc' },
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
        data: { 
          status: 'CANCELLED',
          history: {
            create: {
              oldStatus: order.status as OrderStatus,
              newStatus: 'CANCELLED',
              actorType: ActorType.BUYER,
              actorId: userId,
              note: 'Người mua hủy đơn'
            }
          }
        },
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

  async buyerConfirmReceived(id: number, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id, userId, deletedAt: null },
      });
      if (!order) {
        throw new BadRequestException(this.messageService.t('orderNotFound'));
      }
      if (order.status !== 'PENDING_DELIVERY') {
        throw new BadRequestException(this.messageService.t('invalidOrderTransition'));
      }

      return tx.order.update({
        where: { id },
        data: {
          status: 'DELIVERED',
          history: {
            create: {
              oldStatus: order.status as OrderStatus,
              newStatus: 'DELIVERED',
              actorType: ActorType.BUYER,
              actorId: userId,
              note: 'Người mua xác nhận đã nhận hàng',
            },
          },
        },
        include: orderInclude,
      });
    });
  }

  /** Lấy danh sách sellerId sở hữu sản phẩm trong đơn hàng */
  async getSellerIds(orderId: number): Promise<number[]> {
    const rows = await this.prisma.productSKUSnapshot.findMany({
      where: { orderId },
      select: { sku: { select: { product: { select: { createdById: true } } } } },
      distinct: ['skuId'],
    });
    return [
      ...new Set(
        rows
          .map((r) => r.sku.product.createdById)
          .filter((id): id is number => id != null),
      ),
    ];
  }
}
