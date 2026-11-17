import { Injectable } from '@nestjs/common';
import { OrderStatus, Prisma } from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { orderTotal, round2, todayKey } from './analytics.core.js';

/** Số liệu tổng hợp toàn sàn cho bảng điều khiển của ADMIN. */
@Injectable()
export class AdminDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  /** Tổng hợp có giới hạn dành riêng cho bảng điều khiển toàn sàn của ADMIN. */
  async adminDashboard(days: number) {
    const safeDays = [7, 14, 30].includes(days) ? days : 14;
    const today = todayKey();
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
      (sum, order) => sum + orderTotal(order.snapshots),
      0,
    );
    const pendingRevenue = pendingRevenueOrders.reduce(
      (sum, order) => sum + orderTotal(order.snapshots),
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
        point.revenue = round2(point.revenue + orderTotal(order.snapshots));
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
        current.revenue = round2(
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
      current.revenue = round2(current.revenue + sale.revenue);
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
          delivered: round2(deliveredRevenue),
          pending: round2(pendingRevenue),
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
        total: orderTotal(order.snapshots),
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
}
