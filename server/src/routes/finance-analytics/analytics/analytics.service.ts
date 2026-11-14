import { Injectable } from '@nestjs/common';
import { OrderStatus, Prisma } from '../../../../generated/prisma/client.js';
import { ReviewRepository } from '../../../shared/repositories/review.repository.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';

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

  private orderTotal(snapshots: Array<{ price: number; quantity: number }>) {
    return this.round2(
      snapshots.reduce((sum, item) => sum + item.price * item.quantity, 0),
    );
  }

  /** Tổng hợp có giới hạn dành riêng cho bảng điều khiển toàn sàn của ADMIN. */
  async adminDashboard(days: number) {
    const safeDays = [7, 14, 30].includes(days) ? days : 14;
    const today = this.todayKey();
    const start = new Date(today);
    start.setUTCDate(start.getUTCDate() - (safeDays - 1));
    const activeOrderWhere: Prisma.OrderWhereInput = { deletedAt: null };
    const pendingStatuses: OrderStatus[] = [
      OrderStatus.PENDING_CONFIRMATION,
      OrderStatus.PENDING_PICKUP,
      OrderStatus.PENDING_DELIVERY,
    ];

    const [
      totalUsers,
      activeUsers,
      blockedUsers,
      sellers,
      newSellersCount,
      newSellerRows,
      totalProducts,
      publicProducts,
      pendingModeration,
      orderStatusRows,
      pendingWithdrawals,
      lowStock,
      lowStockItems,
      recentOrders,
      periodOrders,
      deliveredOrders,
      pendingRevenueOrders,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      this.prisma.user.count({ where: { deletedAt: null, status: 'BLOCKED' } }),
      this.prisma.user.count({
        where: { deletedAt: null, role: { name: 'SELLER' } },
      }),
      this.prisma.user.count({
        where: {
          deletedAt: null,
          role: { name: 'SELLER' },
          createdAt: { gte: start },
        },
      }),
      this.prisma.user.findMany({
        where: {
          deletedAt: null,
          role: { name: 'SELLER' },
          createdAt: { gte: start },
        },
        select: {
          id: true,
          name: true,
          email: true,
          shopName: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      this.prisma.product.count({ where: { deletedAt: null } }),
      this.prisma.product.count({
        where: {
          deletedAt: null,
          isPublic: true,
          moderationStatus: 'APPROVED',
        },
      }),
      this.prisma.product.count({
        where: { deletedAt: null, moderationStatus: 'PENDING' },
      }),
      this.prisma.order.groupBy({
        by: ['status'],
        where: activeOrderWhere,
        _count: { _all: true },
      }),
      this.prisma.withdrawalRequest.count({ where: { status: 'PENDING' } }),
      this.prisma.sKU.count({
        where: {
          deletedAt: null,
          stock: { lte: 10 },
          product: { deletedAt: null },
        },
      }),
      this.prisma.sKU.findMany({
        where: {
          deletedAt: null,
          stock: { lte: 10 },
          product: { deletedAt: null },
        },
        select: {
          value: true,
          stock: true,
          product: {
            select: {
              id: true,
              translations: {
                where: { deletedAt: null },
                select: { name: true },
                take: 1,
              },
            },
          },
        },
        orderBy: { stock: 'asc' },
        take: 6,
      }),
      this.prisma.order.findMany({
        where: activeOrderWhere,
        select: {
          id: true,
          status: true,
          paymentMethod: true,
          createdAt: true,
          user: { select: { name: true } },
          snapshots: { select: { price: true, quantity: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
      this.prisma.order.findMany({
        where: { ...activeOrderWhere, createdAt: { gte: start } },
        select: {
          id: true,
          status: true,
          createdAt: true,
          snapshots: {
            select: {
              skuId: true,
              productName: true,
              price: true,
              quantity: true,
            },
          },
        },
      }),
      this.prisma.order.findMany({
        where: { ...activeOrderWhere, status: OrderStatus.DELIVERED },
        select: {
          updatedAt: true,
          snapshots: { select: { price: true, quantity: true } },
        },
      }),
      this.prisma.order.findMany({
        where: { ...activeOrderWhere, status: { in: pendingStatuses } },
        select: { snapshots: { select: { price: true, quantity: true } } },
      }),
    ]);

    const countByStatus = new Map(
      orderStatusRows.map((row) => [row.status, row._count._all]),
    );
    const countStatus = (status: OrderStatus) => countByStatus.get(status) ?? 0;
    const deliveredRevenue = deliveredOrders.reduce(
      (sum, order) => sum + this.orderTotal(order.snapshots),
      0,
    );
    const pendingRevenue = pendingRevenueOrders.reduce(
      (sum, order) => sum + this.orderTotal(order.snapshots),
      0,
    );

    const series = Array.from({ length: safeDays }, (_, index) => {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate() + index);
      return {
        date: date.toISOString().slice(0, 10),
        revenue: 0,
        ordersCreated: 0,
        deliveredOrders: 0,
      };
    });
    const seriesByDate = new Map(series.map((point) => [point.date, point]));
    for (const order of periodOrders) {
      const point = seriesByDate.get(
        order.createdAt.toISOString().slice(0, 10),
      );
      if (point) point.ordersCreated += 1;
    }
    for (const order of deliveredOrders) {
      const point = seriesByDate.get(
        order.updatedAt.toISOString().slice(0, 10),
      );
      if (point) {
        point.deliveredOrders += 1;
        point.revenue = this.round2(
          point.revenue + this.orderTotal(order.snapshots),
        );
      }
    }

    const salesBySku = new Map<
      number,
      { name: string; sales: number; revenue: number }
    >();
    for (const order of periodOrders) {
      if (
        order.status === OrderStatus.CANCELLED ||
        order.status === OrderStatus.RETURNED
      )
        continue;
      for (const snapshot of order.snapshots) {
        const current = salesBySku.get(snapshot.skuId) ?? {
          name: snapshot.productName,
          sales: 0,
          revenue: 0,
        };
        current.sales += snapshot.quantity;
        current.revenue = this.round2(
          current.revenue + snapshot.price * snapshot.quantity,
        );
        salesBySku.set(snapshot.skuId, current);
      }
    }
    const skuIds = [...salesBySku.keys()];
    const skuProducts = skuIds.length
      ? await this.prisma.sKU.findMany({
          where: { id: { in: skuIds } },
          select: { id: true, productId: true },
        })
      : [];
    const productBySku = new Map(
      skuProducts.map((sku) => [sku.id, sku.productId]),
    );
    const productsById = new Map<
      number | null,
      { productId: number | null; name: string; sales: number; revenue: number }
    >();
    for (const [skuId, sale] of salesBySku) {
      const productId = productBySku.get(skuId) ?? null;
      const current = productsById.get(productId) ?? {
        productId,
        name: sale.name,
        sales: 0,
        revenue: 0,
      };
      current.sales += sale.sales;
      current.revenue = this.round2(current.revenue + sale.revenue);
      productsById.set(productId, current);
    }

    return {
      period: { days: safeDays, startDate: start, endDate: today },
      kpis: {
        users: {
          total: totalUsers,
          active: activeUsers,
          blocked: blockedUsers,
          sellers,
        },
        catalog: {
          total: totalProducts,
          public: publicProducts,
          pendingModeration,
        },
        orders: {
          total: orderStatusRows.reduce((sum, row) => sum + row._count._all, 0),
          pendingConfirmation: countStatus(OrderStatus.PENDING_CONFIRMATION),
          pendingPickup: countStatus(OrderStatus.PENDING_PICKUP),
          pendingDelivery: countStatus(OrderStatus.PENDING_DELIVERY),
          delivered: countStatus(OrderStatus.DELIVERED),
          cancelled: countStatus(OrderStatus.CANCELLED),
          returned: countStatus(OrderStatus.RETURNED),
        },
        revenue: {
          delivered: this.round2(deliveredRevenue),
          pending: this.round2(pendingRevenue),
        },
      },
      queue: {
        pendingConfirmation: countStatus(OrderStatus.PENDING_CONFIRMATION),
        pendingPickup: countStatus(OrderStatus.PENDING_PICKUP),
        pendingModeration,
        pendingWithdrawals,
        newSellers: newSellersCount,
        lowStock,
      },
      series,
      recentOrders: recentOrders.map((order) => ({
        id: order.id,
        status: order.status,
        paymentMethod: order.paymentMethod,
        createdAt: order.createdAt,
        customerName: order.user.name,
        itemCount: order.snapshots.reduce(
          (sum, item) => sum + item.quantity,
          0,
        ),
        total: this.orderTotal(order.snapshots),
      })),
      topProducts: [...productsById.values()]
        .sort((a, b) => b.sales - a.sales)
        .slice(0, 6),
      newSellers: newSellerRows,
      lowStockItems: lowStockItems.map((sku) => ({
        productId: sku.product.id,
        productName:
          sku.product.translations[0]?.name ?? `Sản phẩm #${sku.product.id}`,
        skuValue: sku.value,
        stock: sku.stock,
      })),
    };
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
      viewRows.map((r) => [
        r.date.toISOString().slice(0, 10),
        r._sum.views ?? 0,
      ]),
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
      where: {
        id: { in: [...byProduct.keys()] },
        product: { createdById: userId },
      },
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
    const lowStockSkus = await this.prisma.sKU.findMany({
      where: {
        stock: { lte: 10 },
        product: { createdById: userId, deletedAt: null },
        deletedAt: null,
      },
      select: {
        value: true,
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
      const productName =
        sku.product?.translations[0]?.name ?? 'Sản phẩm không xác định';
      alerts.push({
        type: 'LOW_STOCK',
        message: `Sản phẩm "${productName}" (SKU: ${sku.value}) sắp hết hàng. Còn lại: ${sku.stock}`,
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
          sumByStatus([
            'PENDING_CONFIRMATION',
            'PENDING_PICKUP',
            'PENDING_DELIVERY',
          ]),
        ),
      },
      conversionRate:
        viewsTotal > 0
          ? this.round2((orders.length - cancelled) / viewsTotal)
          : 0,
      rating: { average: this.round2(rating.average), count: rating.count },
      topProducts,
      alerts,
    };
  }
}
