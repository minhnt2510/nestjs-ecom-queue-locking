import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import {
  SEGMENT_LABEL,
  SEGMENTS,
  segmentsOf,
  type Segment,
} from './customers.core.js';

export interface CustomerQuery {
  q?: string;
  segment?: Segment;
  sort?: 'spent' | 'orders' | 'lastOrder';
  page: number;
  limit: number;
}

export interface CustomerRow {
  userId: number;
  name: string;
  email: string;
  avatar: string | null;
  orders: number;
  spent: number;
  firstOrderAt: Date | null;
  lastOrderAt: Date | null;
  following: boolean;
  segments: Segment[];
}

/**
 * Khách hàng của shop (GĐ7.1–7.4): danh sách + chỉ số, nhóm tự động, gửi tin/voucher theo nhóm qua job,
 * hồ sơ khách mở từ chat. Đơn tính cho khách = đơn của shop chưa hủy.
 */
@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------- 7.1 / 7.2 ----------

  private async allCustomers(
    shopId: number,
    now = new Date(),
  ): Promise<CustomerRow[]> {
    const [grouped, follows] = await Promise.all([
      this.prisma.order.groupBy({
        by: ['userId'],
        where: {
          createdById: shopId,
          deletedAt: null,
          status: { not: 'CANCELLED' },
        },
        _count: { _all: true },
        _sum: { totalAmount: true },
        _min: { createdAt: true },
        _max: { createdAt: true },
      }),
      this.prisma.sellerFollow.findMany({
        where: { sellerId: shopId },
        select: { followerId: true },
      }),
    ]);
    const followSet = new Set(follows.map((f) => f.followerId));
    const ids = [
      ...new Set([...grouped.map((g) => g.userId), ...followSet]),
    ].filter((id) => id !== shopId);
    const users = ids.length
      ? await this.prisma.user.findMany({
          where: { id: { in: ids }, deletedAt: null },
          select: { id: true, name: true, email: true, avatar: true },
        })
      : [];
    const statOf = new Map(grouped.map((g) => [g.userId, g]));
    return users.map((u) => {
      const g = statOf.get(u.id);
      const stats = {
        orders: g?._count._all ?? 0,
        spent: g?._sum.totalAmount ?? 0,
        lastOrderAt: g?._max.createdAt ?? null,
        following: followSet.has(u.id),
      };
      return {
        userId: u.id,
        name: u.name,
        email: u.email,
        avatar: u.avatar,
        firstOrderAt: g?._min.createdAt ?? null,
        ...stats,
        segments: segmentsOf(stats, now),
      };
    });
  }

  async list(shopId: number, query: CustomerQuery) {
    const all = await this.allCustomers(shopId);
    const q = query.q?.trim().toLowerCase();
    let rows = all.filter(
      (c) =>
        (!query.segment || c.segments.includes(query.segment)) &&
        (!q ||
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q)),
    );
    const sort = query.sort ?? 'spent';
    rows = rows.sort((a, b) =>
      sort === 'orders'
        ? b.orders - a.orders
        : sort === 'lastOrder'
          ? (b.lastOrderAt?.getTime() ?? 0) - (a.lastOrderAt?.getTime() ?? 0)
          : b.spent - a.spent,
    );
    const counts = Object.fromEntries(
      SEGMENTS.map((s) => [
        s,
        all.filter((c) => c.segments.includes(s)).length,
      ]),
    ) as Record<Segment, number>;
    return {
      items: rows.slice(
        (query.page - 1) * query.limit,
        query.page * query.limit,
      ),
      total: rows.length,
      page: query.page,
      limit: query.limit,
      segments: SEGMENTS.map((s) => ({
        key: s,
        label: SEGMENT_LABEL[s],
        count: counts[s],
      })),
    };
  }

  // ---------- 7.4 ----------

  /** Hồ sơ một khách (mở từ chat). Chỉ khách có quan hệ với shop: đã mua, đang theo dõi hoặc đã nhắn tin. */
  async profile(shopId: number, userId: number) {
    const [user, follow, conversation, orders] = await Promise.all([
      this.prisma.user.findFirst({
        where: { id: userId, deletedAt: null },
        select: {
          id: true,
          name: true,
          email: true,
          avatar: true,
          createdAt: true,
        },
      }),
      this.prisma.sellerFollow.findUnique({
        where: {
          followerId_sellerId: { followerId: userId, sellerId: shopId },
        },
      }),
      this.prisma.conversation.findUnique({
        where: { buyerId_sellerId: { buyerId: userId, sellerId: shopId } },
        select: { id: true },
      }),
      this.prisma.order.findMany({
        where: { createdById: shopId, userId, deletedAt: null },
        select: {
          id: true,
          status: true,
          totalAmount: true,
          createdAt: true,
          _count: { select: { snapshots: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    if (!user || (!follow && !conversation && orders.length === 0))
      throw new NotFoundException('Không tìm thấy khách hàng của shop.');
    const counted = orders.filter((o) => o.status !== 'CANCELLED');
    const stats = {
      orders: counted.length,
      spent: counted.reduce((s, o) => s + o.totalAmount, 0),
      lastOrderAt: counted[0]?.createdAt ?? null,
      following: !!follow,
    };
    const returned = orders.filter((o) => o.status === 'RETURNED').length;
    const cancelled = orders.filter((o) => o.status === 'CANCELLED').length;
    return {
      ...user,
      ...stats,
      firstOrderAt: counted[counted.length - 1]?.createdAt ?? null,
      cancelledOrders: cancelled,
      returnedOrders: returned,
      segments: segmentsOf(stats).map((s) => ({
        key: s,
        label: SEGMENT_LABEL[s],
      })),
      recentOrders: orders.slice(0, 5).map((o) => ({
        id: o.id,
        status: o.status,
        totalAmount: o.totalAmount,
        createdAt: o.createdAt,
        items: o._count.snapshots,
      })),
    };
  }

  // ---------- 7.3 ----------
}
