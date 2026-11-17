import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma, OrderStatus } from '../../../generated/prisma/client.js';
import { ROLES } from '../../common/constants/role.constants.js';
import { MessageService } from '../../core/i18n/messages.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import {
  DEFAULT_SLA,
  ORDER_SLA,
  SLA_LIMITS,
  orderSla,
  type ShopSla,
} from '../orders/order-sla.js';
import {
  ManageOrderFilters,
  STATUS_FLOW,
  isOrderStatus,
  orderInclude,
} from './order.types.js';

@Injectable()
export class OrderRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly messageService: MessageService,
  ) {}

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
