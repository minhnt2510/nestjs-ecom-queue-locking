import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  OrderStatus,
  ActorType,
} from '../../../generated/prisma/client.js';
import { ROLES } from '../constants/role.constants.js';
import { MessageService } from '../messages/index.js';
import { PrismaService } from '../services/prisma.service.js';
import { BaseRepository } from './base.repository.js';
import { lockCheckout } from '../utils/checkout-lock.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { DomainEventsService } from '../events/domain-events.service.js';
import { PricingService } from '../pricing/pricing.service.js';
import { appliedPromotionIds, refPostOf } from '../pricing/attribution.js';
import { ShippingService } from '../shipping/shipping.service.js';
import {
  DEFAULT_SLA,
  ORDER_SLA,
  SLA_LIMITS,
  orderSla,
  type ShopSla,
} from '../orders/order-sla.js';

export interface ManageOrderFilters {
  status?: OrderStatus;
  /** Mã đơn, tên hoặc số điện thoại người nhận, tên hoặc email người mua. */
  q?: string;
  from?: Date;
  to?: Date;
  /** Chỉ có tác dụng với admin (seller luôn bị giới hạn trong shop của mình). */
  shopId?: number;
  paymentMethod?: 'COD' | 'VNPAY' | 'VIETQR';
  page: number;
  limit: number;
}

const orderInclude = {
  // productId của SKU để trang chi tiết đơn dẫn tới đúng trang sản phẩm (viết đánh giá)
  snapshots: { include: { sku: { select: { productId: true } } } },
  // GĐ3: vận đơn và hành trình (seller/buyer/admin cùng đọc)
  shipment: true,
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
  PENDING_DELIVERY: ['DELIVERED', 'RETURNED', 'DELIVERY_FAILED'],
  DELIVERED: ['RETURNED'],
  RETURNED: [],
  CANCELLED: [],
  // GĐ3: giao thất bại → giao lại, hoặc hàng hoàn về shop thì hủy đơn (hoàn kho).
  DELIVERY_FAILED: ['PENDING_DELIVERY', 'CANCELLED'],
};

/** Trạng thái đơn do hành trình vận đơn quyết định khi giao qua hãng (provider SIM). */
const CARRIER_DRIVEN: OrderStatus[] = [
  'PENDING_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
];

const isOrderStatus = (value: string): value is OrderStatus =>
  value in STATUS_FLOW;

@Injectable()
export class OrderRepository extends BaseRepository {
  constructor(
    protected readonly prisma: PrismaService,
    private readonly messageService: MessageService,
    private readonly inventory: InventoryService,
    private readonly events: DomainEventsService,
    private readonly pricing: PricingService,
    private readonly shipping: ShippingService,
  ) {
    super(prisma);
  }

  /** Hoàn kho cho mọi dòng của đơn qua sổ kho; mỗi (loại, đơn, SKU) chỉ ghi được một lần. */
  private async restockOrder(
    tx: Prisma.TransactionClient,
    orderId: number,
    type: 'CANCEL_RESTOCK' | 'RETURN_RESTOCK',
    actorId: number | null,
    reason: string,
  ) {
    const snapshots = await tx.productSKUSnapshot.findMany({
      where: { orderId },
    });
    const bySku = new Map<number, number>();
    for (const snap of snapshots)
      bySku.set(snap.skuId, (bySku.get(snap.skuId) ?? 0) + snap.quantity);
    for (const [skuId, quantity] of bySku) {
      await this.inventory.apply(tx, {
        skuId,
        delta: quantity,
        type,
        referenceType: 'ORDER',
        referenceId: orderId,
        actorId,
        reason,
      });
    }
  }

  async findByUserId(userId: number, status?: string) {
    if (status && !isOrderStatus(status)) {
      throw new BadRequestException(
        this.messageService.t('invalidOrderStatus'),
      );
    }
    return this.prisma.order.findMany({
      where: {
        userId,
        deletedAt: null,
        ...(status ? { status: status as OrderStatus } : {}),
      },
      include: orderInclude,
      omit: { checkoutKey: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByIdForUser(id: number, userId: number) {
    return this.prisma.order.findFirst({
      where: { id, userId, deletedAt: null },
      include: orderInclude,
      omit: { checkoutKey: true },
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
      omit: { checkoutKey: true },
      include: {
        ...orderInclude,
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Quyền xem đơn của shop: đơn do shop tạo (đã tách theo shop) hoặc đơn cũ chỉ chứa sản phẩm của shop. */
  private manageScope(
    userId: number,
    roleName: string,
  ): Prisma.OrderWhereInput {
    if (roleName === ROLES.ADMIN) return {};
    return {
      OR: [
        { createdById: userId },
        { snapshots: { every: { sku: { product: { createdById: userId } } } } },
      ],
    };
  }

  /** Danh sách đơn quản lý có lọc, tìm kiếm, phân trang và đếm theo trạng thái (Đ1.5). */
  async searchManage(
    userId: number,
    roleName: string,
    filters: ManageOrderFilters,
  ) {
    const q = filters.q?.trim();
    const qId = q && /^#?\d+$/.test(q) ? Number(q.replace('#', '')) : undefined;
    const base: Prisma.OrderWhereInput = {
      AND: [
        { deletedAt: null },
        this.manageScope(userId, roleName),
        filters.shopId && roleName === ROLES.ADMIN
          ? { createdById: filters.shopId }
          : {},
        filters.paymentMethod ? { paymentMethod: filters.paymentMethod } : {},
        filters.from || filters.to
          ? { createdAt: { gte: filters.from, lte: filters.to } }
          : {},
        q
          ? {
              OR: [
                ...(qId !== undefined && Number.isSafeInteger(qId)
                  ? [{ id: qId }]
                  : []),
                { shippingName: { contains: q, mode: 'insensitive' as const } },
                { shippingPhone: { contains: q } },
                {
                  user: { name: { contains: q, mode: 'insensitive' as const } },
                },
                {
                  user: {
                    email: { contains: q, mode: 'insensitive' as const },
                  },
                },
              ],
            }
          : {},
      ],
    };
    const where: Prisma.OrderWhereInput = filters.status
      ? { AND: [base, { status: filters.status }] }
      : base;
    const [items, total, grouped] = await Promise.all([
      this.prisma.order.findMany({
        where,
        omit: { checkoutKey: true },
        include: {
          ...orderInclude,
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (filters.page - 1) * filters.limit,
        take: filters.limit,
      }),
      this.prisma.order.count({ where }),
      this.prisma.order.groupBy({
        by: ['status'],
        where: base,
        _count: { _all: true },
      }),
    ]);
    const countsByStatus = Object.fromEntries(
      Object.keys(STATUS_FLOW).map((s) => [s, 0]),
    ) as Record<OrderStatus, number>;
    for (const row of grouped) countsByStatus[row.status] = row._count._all;
    // GĐ4.4: kèm hạn xử lý (theo cài đặt từng shop) để danh sách đánh dấu đơn sắp/quá hạn.
    // Shop xem đơn của mình → hạn của chính shop; Admin xem nhiều shop → hạn của shop bán từng đơn.
    const now = new Date();
    const isAdmin = roleName === ROLES.ADMIN;
    const shopOf = (o: (typeof items)[number]) =>
      isAdmin ? (o.createdById ?? 0) : userId;
    const slas = await this.slaByShop(items.map(shopOf));
    return {
      items: items.map((o) => ({
        ...o,
        sla: orderSla(o, now, slas.get(shopOf(o))),
      })),
      total,
      page: filters.page,
      limit: filters.limit,
      countsByStatus,
    };
  }

  /** GĐ8: đơn đã có yêu cầu trả một phần (đang mở hoặc đã hoàn). */
  async hasPartialReturn(orderId: number) {
    const n = await this.prisma.returnRequest.count({
      where: {
        orderId,
        status: {
          in: [
            'REQUESTED',
            'APPROVED',
            'SHIPPING_BACK',
            'RECEIVED',
            'REFUNDED',
            'DISPUTED',
          ],
        },
      },
    });
    return n > 0;
  }

  /** GĐ4.4: hạn xử lý của các shop (shop chưa có cài đặt dùng mặc định của sàn). */
  async slaByShop(shopIds: number[]): Promise<Map<number, ShopSla>> {
    const ids = [...new Set(shopIds)];
    const rows = ids.length
      ? await this.prisma.shopSetting.findMany({
          where: { sellerId: { in: ids } },
          select: { sellerId: true, confirmHours: true, handoverHours: true },
        })
      : [];
    const map = new Map<number, ShopSla>(ids.map((id) => [id, DEFAULT_SLA]));
    for (const r of rows)
      map.set(r.sellerId, {
        confirmHours: r.confirmHours,
        handoverHours: r.handoverHours,
      });
    return map;
  }

  /** GĐ4.6: đơn của shop đặt từ `since`, kèm lịch sử trạng thái, để tính chỉ số vận hành. */
  findForMetrics(userId: number, roleName: string, since: Date) {
    return this.prisma.order.findMany({
      where: {
        AND: [
          { deletedAt: null, createdAt: { gte: since } },
          this.manageScope(userId, roleName),
        ],
      },
      select: {
        status: true,
        createdAt: true,
        history: {
          select: {
            newStatus: true,
            createdAt: true,
            actorType: true,
            reason: true,
          },
        },
      },
    });
  }

  /**
   * GĐ4.5: đơn quá hạn xác nhận cần tự hủy (chỉ đơn đặt từ mốc áp dụng), theo hạn xác nhận của từng shop.
   * Lọc thô bằng hạn ngắn nhất cho phép, rồi so từng đơn với hạn của shop.
   */
  async findOverdueUnconfirmed(
    now: Date,
    limit = 100,
  ): Promise<Array<{ id: number; confirmHours: number }>> {
    const rows = await this.prisma.order.findMany({
      where: {
        deletedAt: null,
        status: 'PENDING_CONFIRMATION',
        createdAt: {
          gte: ORDER_SLA.autoCancelFrom,
          lt: new Date(now.getTime() - SLA_LIMITS.confirmHours.min * 3_600_000),
        },
      },
      select: {
        id: true,
        createdAt: true,
        createdById: true,
        snapshots: {
          take: 1,
          select: {
            sku: { select: { product: { select: { createdById: true } } } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
      take: limit * 5,
    });
    // Shop bán = chủ sản phẩm trong đơn (đơn đã tách theo shop); thiếu thì dùng createdById.
    const shopOf = (r: (typeof rows)[number]) =>
      r.snapshots[0]?.sku.product.createdById ?? r.createdById ?? 0;
    const slas = await this.slaByShop(rows.map(shopOf));
    return rows
      .map((r) => ({
        id: r.id,
        createdAt: r.createdAt,
        confirmHours: (slas.get(shopOf(r)) ?? DEFAULT_SLA).confirmHours,
      }))
      .filter(
        (r) =>
          r.createdAt.getTime() + r.confirmHours * 3_600_000 <= now.getTime(),
      )
      .slice(0, limit)
      .map(({ id, confirmHours }) => ({ id, confirmHours }));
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
      omit: { checkoutKey: true },
      include: {
        ...orderInclude,
        user: { select: { id: true, name: true, email: true } },
      },
    });
  }

  async findStatusById(id: number) {
    return this.prisma.order.findUnique({
      where: { id },
      select: { status: true },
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
          select: {
            sku: { select: { product: { select: { createdById: true } } } },
          },
        },
      },
    });
    if (!order) {
      throw new NotFoundException(this.messageService.t('orderNotFound'));
    }
    if (roleName !== ROLES.ADMIN) {
      const ownsAll =
        order.createdById === userId ||
        order.snapshots.every((s) => s.sku.product.createdById === userId);
      if (!ownsAll) {
        throw new ForbiddenException(this.messageService.t('permissionDenied'));
      }
    }
    return order;
  }

  async updateOrderNote(
    orderId: number,
    sellerNote: string | null | undefined,
    shopId: number,
    roleName: string,
  ) {
    await this.assertManageAccess(this.prisma, orderId, shopId, roleName);

    return this.prisma.order.update({
      where: { id: orderId },
      data: { sellerNote, updatedById: shopId },
      include: orderInclude,
      omit: { checkoutKey: true },
    });
  }

  async updateStatus(
    orderId: number,
    nextStatus: string,
    userId: number,
    roleName: string,
    reason?: string,
    note?: string,
    /** GĐ3: cập nhật theo hành trình vận đơn (webhook hãng / Tự giao); ghi người thao tác là COURIER. */
    opts: {
      courier?: boolean;
      system?: boolean;
      expectedFrom?: OrderStatus;
    } = {},
  ) {
    // GĐ4.5: tác vụ tự động (tự hủy đơn quá hạn) đi cùng nhánh với hãng vận chuyển: không kiểm quyền shop, không có người thao tác.
    const auto = !!(opts.courier || opts.system);
    if (!isOrderStatus(nextStatus)) {
      throw new BadRequestException(
        this.messageService.t('invalidOrderStatus'),
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const order = auto
        ? await tx.order.findFirst({ where: { id: orderId, deletedAt: null } })
        : await this.assertManageAccess(tx, orderId, userId, roleName);
      if (!order)
        throw new NotFoundException(this.messageService.t('orderNotFound'));
      if (opts.expectedFrom && order.status !== opts.expectedFrom) {
        throw new ConflictException(
          this.messageService.t('orderStatusChanged'),
        );
      }
      // GĐ3: đơn đã có vận đơn qua hãng thì trạng thái giao hàng chạy theo hành trình, không đổi tay.
      const shipment = await tx.shipment.findUnique({
        where: { orderId },
        select: { id: true, provider: true, status: true },
      });
      if (shipment && !auto && shipment.status !== 'CANCELLED') {
        if (
          shipment.provider === 'SIM' &&
          CARRIER_DRIVEN.includes(nextStatus)
        ) {
          throw new BadRequestException(
            'Đơn giao qua hãng vận chuyển: trạng thái giao hàng được cập nhật theo hành trình vận đơn.',
          );
        }
        if (
          nextStatus === 'CANCELLED' &&
          ['PICKING', 'IN_TRANSIT', 'RETURNING'].includes(shipment.status)
        ) {
          throw new BadRequestException(
            'Hàng đang ở đơn vị vận chuyển, chưa hủy được đơn.',
          );
        }
      }
      const allowed = STATUS_FLOW[order.status as OrderStatus] ?? [];
      if (!allowed.includes(nextStatus)) {
        throw new BadRequestException(
          this.messageService.t('invalidOrderTransition'),
        );
      }

      // Chỉ chuyển nếu đơn vẫn ở trạng thái vừa đọc: yêu cầu đồng thời thứ hai
      // nhận 0 dòng và bị từ chối, nên kho/tiền chỉ bị tác động một lần.
      const claimed = await tx.order.updateMany({
        where: { id: orderId, status: order.status, deletedAt: null },
        data: { status: nextStatus, updatedById: auto ? null : userId },
      });
      if (claimed.count !== 1) {
        throw new ConflictException(
          this.messageService.t('orderStatusChanged'),
        );
      }
      // Hủy đơn khi vận đơn chưa được lấy hàng: hủy luôn vận đơn.
      if (
        nextStatus === 'CANCELLED' &&
        shipment &&
        shipment.status === 'CREATED'
      ) {
        await tx.shipment.updateMany({
          where: { id: shipment.id, status: 'CREATED' },
          data: { status: 'CANCELLED' },
        });
      }

      // Record Order History
      let actorType: ActorType = ActorType.SELLER;
      // 14/10: admin ghi ADMIN (trước đây ghi SYSTEM, lẫn với tác vụ tự động như IPN VNPAY).
      if (roleName === ROLES.ADMIN) actorType = ActorType.ADMIN;
      else if (roleName === ROLES.USER) actorType = ActorType.BUYER;
      if (opts.courier) actorType = ActorType.COURIER;
      if (opts.system) actorType = ActorType.SYSTEM;

      await tx.orderHistory.create({
        data: {
          orderId,
          oldStatus: order.status as OrderStatus,
          newStatus: nextStatus as OrderStatus,
          actorType,
          actorId: auto ? null : userId,
          reason,
          note,
        },
      });

      // GĐ2.4: hủy đơn thì trả lượt voucher và suất flash sale (trả hàng thì không).
      if (nextStatus === 'CANCELLED') {
        await this.pricing.release(tx, { orderId });
      }

      // Hoàn kho khi hủy / trả hàng (qua sổ kho)
      if (nextStatus === 'CANCELLED' || nextStatus === 'RETURNED') {
        await this.restockOrder(
          tx,
          orderId,
          nextStatus === 'CANCELLED' ? 'CANCEL_RESTOCK' : 'RETURN_RESTOCK',
          auto ? null : userId,
          reason ?? (nextStatus === 'CANCELLED' ? 'Hủy đơn' : 'Trả hàng'),
        );
      }

      await this.events.emit(tx, {
        type: 'ORDER_STATUS_CHANGED',
        aggregateType: 'ORDER',
        aggregateId: orderId,
        shopId: order.createdById,
        payload: {
          from: order.status,
          to: nextStatus,
          actorType,
          actorId: userId,
        },
      });

      const updated = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: orderInclude,
        omit: { checkoutKey: true },
      });
      return Object.assign(updated, {
        previousStatus: order.status as OrderStatus,
      });
    });
  }

  async createOrder(
    userId: number,
    cartItemIds?: number[],
    shipping?: {
      shippingName?: string;
      shippingPhone?: string;
      shippingAddress?: string;
      /** GĐ3: mã tỉnh/thành nhận (AdminArea), bắt buộc để tính phí ship. */
      shippingProvinceCode?: string;
    },
    voucherCodes: string[] = [],
    requestKey?: string,
    expectedTotal?: number,
  ) {
    return this.prisma.$transaction(async (tx) => {
      // Chờ lần checkout trước (COD hoặc VNPAY) của cùng người mua commit xong.
      await lockCheckout(tx, userId);
      // GĐ1.13: gửi lại cùng requestKey (nhấn lặp, mạng chập chờn) trả về đúng các đơn đã tạo.
      if (requestKey) {
        const orders = await tx.order.findMany({
          where: { userId, checkoutKey: requestKey },
          include: orderInclude,
          omit: { checkoutKey: true },
          orderBy: { id: 'asc' },
        });
        if (orders.length) return { orders, replayed: true };
      }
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
        throw new BadRequestException(
          this.messageService.t('cartItemNotFound'),
        );
      }
      // Không đặt COD bằng cart item đang được giữ cho giao dịch VNPAY chưa kết thúc.
      const reserved = await tx.cartItem.count({
        where: {
          id: { in: items.map((i) => i.id) },
          lockedPayment: { status: 'PENDING', expiresAt: { gt: new Date() } },
        },
      });
      if (reserved > 0) {
        throw new BadRequestException(
          this.messageService.t('cartItemReservedForPayment'),
        );
      }

      const totalBySku = new Map<number, { quantity: number; stock: number }>();
      for (const item of items) {
        if (item.sku.deletedAt || item.sku.product.deletedAt) {
          throw new BadRequestException(
            'Sản phẩm hoặc phiên bản đã ngừng bán. Vui lòng cập nhật giỏ hàng.',
          );
        }
        const current = totalBySku.get(item.skuId);
        const next = (current?.quantity ?? 0) + item.quantity;
        totalBySku.set(item.skuId, { quantity: next, stock: item.sku.stock });
      }
      for (const { quantity, stock } of totalBySku.values()) {
        if (quantity > stock) {
          throw new BadRequestException(
            this.messageService.t('insufficientStock'),
          );
        }
      }

      // Khuyến mãi DISCOUNT/FLASH_SALE theo sản phẩm đang hiệu lực
      const shopIds = new Set(
        items
          .map((i) => i.sku.product.createdById)
          .filter((id): id is number => id != null),
      );

      // Check vacation mode
      const shopsOnVacation = await tx.shopSetting.findMany({
        where: { sellerId: { in: [...shopIds] }, vacationMode: true },
        select: { seller: { select: { shopName: true, name: true } } },
      });
      if (shopsOnVacation.length > 0) {
        throw new BadRequestException(
          `Cửa hàng ${shopsOnVacation[0].seller.shopName || shopsOnVacation[0].seller.name} đang trong chế độ tạm nghỉ, không thể đặt hàng.`,
        );
      }
      // GĐ3: phí ship theo shop (tỉnh lấy hàng → tỉnh nhận, cân nặng SKU).
      const provinceCode = await this.shipping.assertProvince(
        shipping?.shippingProvinceCode,
      );
      const shippingQuote = await this.shipping.quoteForLines(
        tx,
        items.map((item) => ({
          shopId: item.sku.product.createdById ?? 0,
          skuId: item.skuId,
          quantity: item.quantity,
        })),
        provinceCode,
      );
      // GĐ2: tính giá qua PricingService (giảm giá/flash sale → combo → voucher → freeship).
      const quote = await this.pricing.quote(
        tx,
        userId,
        items.map((item) => ({
          key: item.id,
          skuId: item.skuId,
          productId: item.sku.productId,
          shopId: item.sku.product.createdById ?? 0,
          basePrice: item.sku.price,
          quantity: item.quantity,
        })),
        voucherCodes,
        new Date(),
        shippingQuote.feeByShop,
      );
      this.pricing.assertNoVoucherErrors(quote);
      this.pricing.assertExpectedTotal(quote, expectedTotal);
      const pricedByKey = new Map(quote.lines.map((l) => [l.key, l]));

      // Nhóm sản phẩm theo từng shop để tạo sub-order độc lập
      const itemsByShop = new Map<number | null, typeof items>();
      for (const item of items) {
        const shopId = item.sku.product.createdById ?? null;
        if (!itemsByShop.has(shopId)) {
          itemsByShop.set(shopId, []);
        }
        itemsByShop.get(shopId)!.push(item);
      }

      const createdOrders: Array<Awaited<ReturnType<typeof tx.order.create>>> =
        [];

      for (const [shopId, shopItems] of itemsByShop.entries()) {
        const shopQuote = quote.shops.find((sq) => sq.shopId === (shopId ?? 0));
        const shopSnapshotRows = shopItems.map((item) => {
          const priced = pricedByKey.get(item.id)!;
          return {
            productName: item.sku.product.translations[0]?.name ?? '',
            price: Math.round(priced.finalUnitPrice),
            lineTotal: priced.lineTotal,
            discountAmount:
              priced.basePrice * priced.quantity - priced.lineTotal,
            images: item.sku.images as Prisma.InputJsonValue,
            skuValue: item.sku.value,
            quantity: item.quantity,
            skuId: item.skuId,
          };
        });
        const appliedCodes = [
          shopQuote?.voucher?.code,
          shopQuote?.freeship?.code,
        ]
          .filter(Boolean)
          .join(',');

        const order = await tx.order.create({
          data: {
            userId,
            createdById: shopId ?? undefined,
            status: 'PENDING_CONFIRMATION',
            paymentMethod: 'COD',
            voucherCode: appliedCodes || null,
            itemsSubtotal: shopQuote?.itemsSubtotal ?? 0,
            productDiscount: shopQuote?.productDiscount ?? 0,
            comboDiscount: shopQuote?.comboDiscount ?? 0,
            voucherDiscount: shopQuote?.voucherDiscount ?? 0,
            shippingFee: shopQuote?.shippingFee ?? 0,
            shippingDiscount: shopQuote?.shippingDiscount ?? 0,
            totalAmount: shopQuote?.total ?? 0,
            shippingName: shipping?.shippingName ?? null,
            shippingPhone: shipping?.shippingPhone ?? null,
            shippingAddress: shipping?.shippingAddress ?? null,
            shippingProvinceCode: provinceCode,
            // GĐ7.6/7.8: quy kết bài đăng (ref) và khuyến mãi đã áp
            refPostId: refPostOf(shopItems),
            checkoutKey: requestKey ?? null,
            promotionIds: appliedPromotionIds(quote, shopId ?? 0),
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

      // Giữ suất flash sale, lượt voucher có điều kiện; ghi lượt dùng theo đơn (GĐ2.4, GĐ2.7).
      await this.pricing.reserve(tx, quote, userId, {
        orderIdByShop: new Map(
          createdOrders.map((o) => [o.createdById ?? 0, o.id]),
        ),
      });

      // Xuất kho qua sổ kho: trừ có điều kiện stock >= số lượng, ghi movement SALE theo đơn.
      const orderByShop = new Map(
        createdOrders.map((o) => [o.createdById ?? null, o.id]),
      );
      for (const item of items) {
        const orderId = orderByShop.get(item.sku.product.createdById ?? null);
        await this.inventory.apply(tx, {
          skuId: item.skuId,
          delta: -item.quantity,
          type: 'SALE',
          referenceType: 'ORDER',
          referenceId: orderId,
          actorId: userId,
          reason: 'Đặt hàng COD',
        });
      }

      await tx.cartItem.deleteMany({
        where: { id: { in: items.map((i) => i.id) } },
      });

      for (const order of createdOrders) {
        await this.events.emit(tx, {
          type: 'ORDER_CREATED',
          aggregateType: 'ORDER',
          aggregateId: order.id,
          shopId: order.createdById,
          payload: { paymentMethod: 'COD', buyerId: userId },
        });
      }
      const orders = await tx.order.findMany({
        where: { id: { in: createdOrders.map((o) => o.id) } },
        include: orderInclude,
        omit: { checkoutKey: true },
        orderBy: { id: 'asc' },
      });
      return { orders, replayed: false };
    });
  }

  async cancelOrder(id: number, userId: number, reason?: string) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id, userId, deletedAt: null },
        include: orderInclude,
        omit: { checkoutKey: true },
      });

      if (!order) {
        throw new BadRequestException(this.messageService.t('orderNotFound'));
      }
      if (
        order.status !== 'PENDING_CONFIRMATION' &&
        order.status !== 'PENDING_PICKUP'
      ) {
        throw new BadRequestException(
          this.messageService.t('cannotCancelOrder'),
        );
      }
      // Shop đã tạo vận đơn (hàng đang chờ hãng lấy) → người mua không tự hủy được, tránh vận đơn mồ côi.
      if (
        order.status === 'PENDING_PICKUP' &&
        order.shipment &&
        order.shipment.status !== 'CANCELLED'
      ) {
        throw new BadRequestException(
          'Shop đã tạo vận đơn cho đơn này. Vui lòng liên hệ shop qua Chat để hủy.',
        );
      }

      // Claim theo trạng thái vừa đọc để seller/buyer hủy đồng thời không hoàn kho hai lần.
      const claimed = await tx.order.updateMany({
        where: { id, userId, status: order.status, deletedAt: null },
        data: { status: 'CANCELLED' },
      });
      if (claimed.count !== 1) {
        throw new ConflictException(
          this.messageService.t('orderStatusChanged'),
        );
      }
      await tx.orderHistory.create({
        data: {
          orderId: id,
          oldStatus: order.status as OrderStatus,
          newStatus: 'CANCELLED',
          actorType: ActorType.BUYER,
          actorId: userId,
          reason: reason ?? null,
          note: 'Người mua hủy đơn',
        },
      });

      // Hoàn kho qua sổ kho
      await this.restockOrder(
        tx,
        id,
        'CANCEL_RESTOCK',
        userId,
        'Người mua hủy đơn',
      );
      await this.pricing.release(tx, { orderId: id });
      await this.events.emit(tx, {
        type: 'ORDER_STATUS_CHANGED',
        aggregateType: 'ORDER',
        aggregateId: id,
        shopId: order.createdById,
        payload: {
          from: order.status,
          to: 'CANCELLED',
          actorType: 'BUYER',
          actorId: userId,
        },
      });

      return tx.order.findUniqueOrThrow({
        where: { id },
        include: orderInclude,
        omit: { checkoutKey: true },
      });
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
        throw new BadRequestException(
          this.messageService.t('invalidOrderTransition'),
        );
      }

      const claimed = await tx.order.updateMany({
        where: { id, userId, status: 'PENDING_DELIVERY', deletedAt: null },
        data: { status: 'DELIVERED' },
      });
      if (claimed.count !== 1) {
        throw new ConflictException(
          this.messageService.t('orderStatusChanged'),
        );
      }
      await tx.orderHistory.create({
        data: {
          orderId: id,
          oldStatus: order.status as OrderStatus,
          newStatus: 'DELIVERED',
          actorType: ActorType.BUYER,
          actorId: userId,
          note: 'Người mua xác nhận đã nhận hàng',
        },
      });
      await this.events.emit(tx, {
        type: 'ORDER_STATUS_CHANGED',
        aggregateType: 'ORDER',
        aggregateId: id,
        shopId: order.createdById,
        payload: {
          from: order.status,
          to: 'DELIVERED',
          actorType: 'BUYER',
          actorId: userId,
        },
      });
      return tx.order.findUniqueOrThrow({
        where: { id },
        include: orderInclude,
        omit: { checkoutKey: true },
      });
    });
  }

  /** Lấy danh sách sellerId sở hữu sản phẩm trong đơn hàng */
  async getSellerIds(orderId: number): Promise<number[]> {
    const rows = await this.prisma.productSKUSnapshot.findMany({
      where: { orderId },
      select: {
        sku: { select: { product: { select: { createdById: true } } } },
      },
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
