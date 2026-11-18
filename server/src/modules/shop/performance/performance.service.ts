import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { programReport, type ProgramType } from './performance.core.js';

/** Đo hiệu quả của shop (GĐ7.8): báo cáo từng chương trình trong `days` ngày gần nhất. */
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

  async programs(shopId: number, days: number) {
    const { at } = this.since(days);
    const orders = await this.prisma.order.findMany({
      where: { sellerId: shopId, createdAt: { gte: at } },
      select: {
        id: true,
        userId: true,
        status: true,
        total: true,
        discount: true,
      },
    });
    // Đơn ↔ khuyến mãi theo lượt dùng đã ghi (voucher, flash sale, combo).
    const used = orders.length
      ? await this.prisma.promotionRedemption.findMany({
          where: { orderId: { in: orders.map((o) => o.id) }, status: 'USED' },
          select: { orderId: true, promotionId: true },
        })
      : [];
    const promosOf = new Map<number, number[]>();
    for (const u of used) {
      if (u.orderId == null) continue;
      promosOf.set(u.orderId, [
        ...(promosOf.get(u.orderId) ?? []),
        u.promotionId,
      ]);
    }
    const promoIds = [...new Set(used.map((u) => u.promotionId))];
    const buyerIds = [...new Set(orders.map((o) => o.userId))];
    const [promos, firsts] = await Promise.all([
      promoIds.length
        ? this.prisma.promotion.findMany({
            where: { id: { in: promoIds } },
            select: {
              id: true,
              name: true,
              type: true,
              campaign: { select: { name: true } },
            },
          })
        : [],
      this.prisma.order.groupBy({
        by: ['userId'],
        where: {
          sellerId: shopId,
          status: { not: 'CANCELLED' },
          userId: { in: buyerIds },
        },
        _min: { id: true },
      }),
    ]);
    const rows = programReport(
      orders.map((o) => ({ ...o, promotionIds: promosOf.get(o.id) ?? [] })),
      promos.map((p) => ({
        id: p.id,
        name: p.name,
        type: p.type as ProgramType,
        campaignName: p.campaign?.name ?? null,
      })),
      new Map<number, number>(
        firsts.map((f) => [f.userId, f._min.id ?? 0] as [number, number]),
      ),
    );
    // Không còn quy kết đơn theo bài đăng.
    return {
      days,
      programs: rows,
      posts: [] as Array<{ postId: number; orders: number; revenue: number }>,
    };
  }
}
