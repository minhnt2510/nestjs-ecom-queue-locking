import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma, OrderStatus } from '../../../generated/prisma/client.js';
import { ROLES } from '../../common/constants/role.constants.js';
import { MessageService } from '../../core/messages/messages.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import {
  DEFAULT_SLA,
  ORDER_SLA,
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
        ...(status ? { status: status as OrderStatus } : {}),
      },
      include: orderInclude,
      omit: { checkoutKey: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByIdForUser(id: number, userId: number) {
    return this.prisma.order.findFirst({
      where: { id, userId },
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
      ...(roleName === ROLES.ADMIN
        ? {}
        : {
            sellerId: userId,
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
    return { sellerId: userId };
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
        {},
        this.manageScope(userId, roleName),
        filters.shopId && roleName === ROLES.ADMIN
          ? { sellerId: filters.shopId }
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
      isAdmin ? o.sellerId : userId;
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

  /** GĐ4.4: hạn xử lý — hằng số chung của sàn cho mọi shop. */
  slaByShop(shopIds: number[]): Promise<Map<number, ShopSla>> {
    return Promise.resolve(new Map(shopIds.map((id) => [id, DEFAULT_SLA])));
  }

  /** GĐ4.6: đơn của shop đặt từ `since`, kèm lịch sử trạng thái, để tính chỉ số vận hành. */
  findForMetrics(userId: number, roleName: string, since: Date) {
    return this.prisma.order.findMany({
      where: {
        AND: [
          { createdAt: { gte: since } },
          this.manageScope(userId, roleName),
        ],
      },
      select: {
        status: true,
        createdAt: true,
        history: {
          select: {
            status: true,
            createdAt: true,
            actor: true,
            note: true,
          },
        },
      },
    });
  }

  /** GĐ4.5: đơn quá hạn xác nhận cần tự hủy (chỉ đơn đặt từ mốc áp dụng). */
  async findOverdueUnconfirmed(
    now: Date,
    limit = 100,
  ): Promise<Array<{ id: number; confirmHours: number }>> {
    const { confirmHours } = DEFAULT_SLA;
    const rows = await this.prisma.order.findMany({
      where: {
        status: 'PENDING_CONFIRMATION',
        createdAt: {
          gte: ORDER_SLA.autoCancelFrom,
          lte: new Date(now.getTime() - confirmHours * 3_600_000),
        },
      },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
    return rows.map(({ id }) => ({ id, confirmHours }));
  }

  async findOneManage(id: number, userId: number, roleName: string) {
    const where: Prisma.OrderWhereInput = {
      id,
      ...(roleName === ROLES.ADMIN
        ? {}
        : {
            sellerId: userId,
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

  /** Shop bán của đơn (mỗi đơn thuộc đúng một shop). */
  async getSellerIds(orderId: number): Promise<number[]> {
    const o = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { sellerId: true },
    });
    return o ? [o.sellerId] : [];
  }
}
