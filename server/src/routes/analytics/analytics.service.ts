import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { ReviewRepository } from '../../shared/repositories/review.repository.js';
import { PrismaService } from '../../shared/services/prisma.service.js';

/** Số ngày gần nhất hiển thị trên biểu đồ lượt xem. */
const SERIES_DAYS = 14;

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reviewRepository: ReviewRepository,
  ) {}

  private round2 = (n: number) => Math.round(n * 100) / 100;

  /** Khóa ngày theo UTC để khớp cột @db.Date (tránh lệch múi giờ). */
  private todayKey() {
    const now = new Date();
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  }

  async trackView(productId: number) {
    const date = this.todayKey();
    await this.prisma.productView.upsert({
      where: { productId_date: { productId, date } },
      update: { views: { increment: 1 } },
      create: { productId, date, views: 1 },
    });
  }

  async overview(userId: number, days: number) {
    const safeDays = Math.min(Math.max(1, days), 90);
    // UTC midnight để khớp cột @db.Date (tránh lệch múi giờ ở where + series)
    const today = this.todayKey();
    const start = new Date(today);
    start.setUTCDate(start.getUTCDate() - (safeDays - 1));

    const seriesStart = new Date(today);
    seriesStart.setUTCDate(seriesStart.getUTCDate() - (SERIES_DAYS - 1));
    const viewQueryStart = start < seriesStart ? start : seriesStart;

    const sellerWhere: Prisma.ProductWhereInput = { createdById: userId };

    const [viewRows, orders, rating, viewByProduct] = await Promise.all([
      this.prisma.productView.groupBy({
        by: ['date'],
        where: { product: sellerWhere, date: { gte: viewQueryStart } },
        _sum: { views: true },
      }),
      this.prisma.order.findMany({
        where: {
          createdAt: { gte: start },
          deletedAt: null,
          snapshots: { some: { sku: { product: { createdById: userId } } } },
        },
        select: {
          status: true,
          snapshots: {
            where: { sku: { product: { createdById: userId } } },
            select: {
              price: true,
              quantity: true,
              productName: true,
              skuId: true,
            },
          },
        },
      }),
      this.reviewRepository.summary({ product: sellerWhere }),
      this.prisma.productView.groupBy({
        by: ['productId'],
        where: { product: sellerWhere, date: { gte: start } },
        _sum: { views: true },
      }),
    ]);

    // Lượt xem: tổng + chuỗi 14 ngày (zero-fill)
    const viewsTotal = viewRows
      .filter((r) => r.date >= start)
      .reduce((sum, r) => sum + (r._sum.views ?? 0), 0);
    const viewsByDate = new Map(
      viewRows.map((r) => [r.date.toISOString().slice(0, 10), r._sum.views ?? 0]),
    );
    const viewsSeries: Array<{ date: string; views: number }> = [];
    for (let i = SERIES_DAYS - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setUTCDate(today.getUTCDate() - i);
      const key = d.toISOString().slice(0, 10);
      viewsSeries.push({ date: key, views: viewsByDate.get(key) ?? 0 });
    }

    // Đơn hàng + doanh thu
    const countByStatus = (s: string) =>
      orders.filter((o) => o.status === s).length;
    const sumByStatus = (statuses: string[]) =>
      orders
        .filter((o) => statuses.includes(o.status))
        .reduce(
          (sum, o) =>
            sum +
            o.snapshots.reduce((s, snap) => s + snap.price * snap.quantity, 0),
          0,
        );
    const delivered = countByStatus('DELIVERED');
    const cancelled = countByStatus('CANCELLED');
    const returned = countByStatus('RETURNED');
    const completed = delivered + cancelled + returned;

    // Top sản phẩm theo đơn đã lấy (scope nhất quán)
    const byProduct = new Map<
      number,
      { name: string; sales: number; revenue: number }
    >();
    for (const o of orders) {
      for (const s of o.snapshots) {
        const entry = byProduct.get(s.skuId) ?? {
          name: s.productName,
          sales: 0,
          revenue: 0,
        };
        entry.sales += s.quantity;
        entry.revenue += s.price * s.quantity;
        byProduct.set(s.skuId, entry);
      }
    }
    // groupBy theo skuId → map ngược sang productId để gom sản phẩm
    const skuToProduct = await this.prisma.sKU.findMany({
      where: { id: { in: [...byProduct.keys()] }, product: { createdById: userId } },
      select: { id: true, productId: true },
    });
    const productByProductId = new Map<
      number,
      { name: string; sales: number; revenue: number }
    >();
    for (const sku of skuToProduct) {
      const entry = byProduct.get(sku.id)!;
      const current = productByProductId.get(sku.productId) ?? {
        name: entry.name,
        sales: 0,
        revenue: 0,
      };
      current.sales += entry.sales;
      current.revenue += entry.revenue;
      productByProductId.set(sku.productId, current);
    }
    const viewsByProductId = new Map(
      viewByProduct.map((r) => [r.productId, r._sum.views ?? 0]),
    );
    const topProducts = [...productByProductId.entries()]
      .map(([productId, p]) => ({
        productId,
        name: p.name,
        views: viewsByProductId.get(productId) ?? 0,
        sales: p.sales,
        revenue: this.round2(p.revenue),
      }))
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 5);

    // Cảnh báo (bỏ qua khi ít dữ liệu — dưới 5 đơn hoàn thành)
    const alerts: Array<{ type: string; message: string }> = [];
    if (completed >= 5) {
      const fulfillmentRate = delivered / completed;
      const cancelRate = cancelled / completed;
      const returnRate = returned / completed;
      if (fulfillmentRate < 0.8) {
        alerts.push({
          type: 'LOW_FULFILLMENT',
          message: `Tỷ lệ giao hàng thành công thấp (${Math.round(fulfillmentRate * 100)}%)`,
        });
      }
      if (cancelRate > 0.1) {
        alerts.push({
          type: 'HIGH_CANCEL',
          message: `Tỷ lệ hủy đơn cao (${Math.round(cancelRate * 100)}%)`,
        });
      }
      if (returnRate > 0.1) {
        alerts.push({
          type: 'HIGH_RETURN',
          message: `Tỷ lệ trả hàng cao (${Math.round(returnRate * 100)}%)`,
        });
      }
    }
    for (const [productId, views] of viewsByProductId) {
      if (views >= 30 && !productByProductId.has(productId)) {
        const product = await this.prisma.product.findFirst({
          where: { id: productId },
          select: {
            translations: {
              where: { deletedAt: null },
              select: { name: true },
              take: 1,
            },
          },
        });
        alerts.push({
          type: 'NO_SALES',
          message: `Sản phẩm "${product?.translations[0]?.name ?? '#' + productId}" có lượt xem cao nhưng chưa có đơn`,
        });
      }
    }

    // Cảnh báo tồn kho thấp (dưới 10 sản phẩm)
    const lowStockSkus = await this.prisma.productSku.findMany({
      where: {
        stock: { lte: 10 },
        product: { createdById: userId, deletedAt: null },
        deletedAt: null,
      },
      select: {
        sku: true,
        stock: true,
        product: {
          select: {
            translations: {
              where: { deletedAt: null },
              select: { name: true },
              take: 1,
            },
          },
        },
      },
      take: 10, // Giới hạn lấy 10 SKU để tránh quá tải tin nhắn
    });

    for (const sku of lowStockSkus) {
      const productName = sku.product?.translations[0]?.name ?? 'Sản phẩm không xác định';
      alerts.push({
        type: 'LOW_STOCK',
        message: `Sản phẩm "${productName}" (SKU: ${sku.sku}) sắp hết hàng. Còn lại: ${sku.stock}`,
      });
    }

    return {
      views: { total: viewsTotal, series: viewsSeries },
      orders: {
        total: orders.length,
        delivered,
        cancelled,
        returned,
        pending: orders.length - completed,
      },
      revenue: {
        delivered: this.round2(sumByStatus(['DELIVERED'])),
        pending: this.round2(
          sumByStatus(['PENDING_CONFIRMATION', 'PENDING_PICKUP', 'PENDING_DELIVERY']),
        ),
      },
      conversionRate:
        viewsTotal > 0 ? this.round2((orders.length - cancelled) / viewsTotal) : 0,
      rating: { average: this.round2(rating.average), count: rating.count },
      topProducts,
      alerts,
    };
  }
}
