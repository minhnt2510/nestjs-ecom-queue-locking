import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { funnel, programReport, type ProgramType } from './performance.core.js';

/** Đo hiệu quả của shop (GĐ7.8): phễu và báo cáo từng chương trình trong `days` ngày gần nhất. */
@Injectable()
export class PerformanceService {
  constructor(private readonly prisma: PrismaService) {}

  private since(days: number) {
    const now = new Date();
    const today = new Date(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()),
    );
    return {
      start: new Date(today.getTime() - (days - 1) * 86_400_000),
      at: new Date(Date.now() - days * 86_400_000),
    };
  }

  async funnel(shopId: number, days: number) {
    const { start, at } = this.since(days);
    const [views, orders, delivered] = await Promise.all([
      this.prisma.productView.aggregate({
        where: { date: { gte: start }, product: { createdById: shopId } },
        _sum: { views: true, cartAdds: true },
      }),
      this.prisma.order.count({
        where: { createdById: shopId, deletedAt: null, createdAt: { gte: at } },
      }),
      this.prisma.order.count({
        where: {
          createdById: shopId,
          deletedAt: null,
          createdAt: { gte: at },
          status: { in: ['DELIVERED', 'RETURNED'] },
        },
      }),
    ]);
    const daily = await this.prisma.productView.groupBy({
      by: ['date'],
      where: { date: { gte: start }, product: { createdById: shopId } },
      _sum: { views: true, cartAdds: true },
      orderBy: { date: 'asc' },
    });
    return {
      days,
      ...funnel({
        views: views._sum.views ?? 0,
        cartAdds: views._sum.cartAdds ?? 0,
        orders,
        delivered,
      }),
      daily: daily.map((d) => ({
        date: d.date.toISOString().slice(0, 10),
        views: d._sum.views ?? 0,
        cartAdds: d._sum.cartAdds ?? 0,
      })),
    };
  }

  async programs(shopId: number, days: number) {
    const { at } = this.since(days);
    const orders = await this.prisma.order.findMany({
      where: {
        createdById: shopId,
        deletedAt: null,
        createdAt: { gte: at },
        NOT: { promotionIds: { isEmpty: true } },
      },
      select: {
        id: true,
        userId: true,
        status: true,
        totalAmount: true,
        productDiscount: true,
        comboDiscount: true,
        voucherDiscount: true,
        shippingDiscount: true,
        promotionIds: true,
      },
    });
    const promoIds = [...new Set(orders.flatMap((o) => o.promotionIds))];
    const buyerIds = [...new Set(orders.map((o) => o.userId))];
    const [promos, firsts, redeemed] = await Promise.all([
      promoIds.length
        ? this.prisma.promotion.findMany({
            where: { id: { in: promoIds } },
            select: {
              id: true,
              name: true,
              type: true,
              campaignSlot: {
                select: { campaign: { select: { name: true } } },
              },
            },
          })
        : [],
      this.prisma.order.groupBy({
        by: ['userId'],
        where: {
          createdById: shopId,
          deletedAt: null,
          status: { not: 'CANCELLED' },
          userId: { in: buyerIds },
        },
        _min: { id: true },
      }),
      this.prisma.promotionRedemption.groupBy({
        by: ['promotionId'],
        where: {
          promotionId: { in: promoIds },
          status: 'USED',
          orderId: {
            in: orders.filter((o) => o.status !== 'CANCELLED').map((o) => o.id),
          },
        },
        _sum: { discountAmount: true },
      }),
    ]);
    const rows = programReport(
      orders,
      promos.map((p) => ({
        id: p.id,
        name: p.name,
        type: p.type as ProgramType,
        campaignName: p.campaignSlot?.campaign.name ?? null,
      })),
      new Map<number, number>(
        firsts.map((f) => [f.userId, f._min.id ?? 0] as [number, number]),
      ),
      new Map<number, number>(
        redeemed
          .filter((r) => (r._sum.discountAmount ?? 0) > 0)
          .map(
            (r) =>
              [r.promotionId, r._sum.discountAmount ?? 0] as [number, number],
          ),
      ),
    );
    // Đơn từ bài đăng (GĐ7.6) cùng kỳ
    const fromPosts = await this.prisma.order.groupBy({
      by: ['refPostId'],
      where: {
        createdById: shopId,
        deletedAt: null,
        createdAt: { gte: at },
        refPostId: { not: null },
        status: { not: 'CANCELLED' },
      },
      _count: { _all: true },
      _sum: { totalAmount: true },
    });
    return {
      days,
      programs: rows,
      posts: fromPosts
        .map((p) => ({
          postId: p.refPostId!,
          orders: p._count._all,
          revenue: p._sum.totalAmount ?? 0,
        }))
        .sort((a, b) => b.revenue - a.revenue),
    };
  }
}
