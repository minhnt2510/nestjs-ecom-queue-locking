import { Injectable } from '@nestjs/common';
import type { OrderStatus } from '../../../../generated/prisma/client.js';
import {
  DEFAULT_SLA,
  operationMetrics,
  orderSla,
  type ShopSla,
} from '../../../shared/orders/order-sla.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { lineAmount } from '../../../shared/utils/money.js';
import { DEFAULT_LOW_STOCK_THRESHOLD } from '../../../shared/inventory/inventory.service.js';
import { SHOP_RESPONSE_HOURS } from '../../logistics/returns/returns.core.js';
import { FinanceService } from '../../finance-analytics/finance/finance.service.js';
import {
  daysOfStock,
  type StockSignal,
  type SuggestionInput,
  type ToolResult,
} from './seller-assistant.core.js';
import { DAY } from './seller-assistant.types.js';
/** Cửa sổ quan sát tốc độ bán và lượt xem cho gợi ý (ngày) */
const SIGNAL_WINDOW_DAYS = 14;
const NOT_SOLD: OrderStatus[] = ['CANCELLED', 'RETURNED'];

/** Số liệu của shop cho trợ lý người bán: tổng quan, đơn cần xử lý, bán chạy, tồn kho, trả hàng, tài chính. */
@Injectable()
export class SellerShopDataService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly finance: FinanceService,
  ) {}

  async overview(shopId: number, days: number): Promise<ToolResult> {
    // Cùng cách tính với trang Phân tích (analytics.service): kỳ tính theo ngày (từ 0h của `days - 1` ngày trước),
    // doanh thu = tiền hàng của shop (đơn giá × số lượng), không gồm phí vận chuyển.
    const now = new Date();
    const today = new Date(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()),
    );
    const since = new Date(today.getTime() - (days - 1) * DAY);
    const prevSince = new Date(since.getTime() - days * DAY);
    const base = { createdById: shopId, deletedAt: null };
    const select = {
      status: true,
      snapshots: { select: { price: true, quantity: true } },
    } as const;
    const [current, previous] = await Promise.all([
      this.prisma.order.findMany({
        where: { ...base, createdAt: { gte: since } },
        select,
        take: 10000,
      }),
      this.prisma.order.findMany({
        where: { ...base, createdAt: { gte: prevSince, lt: since } },
        select,
        take: 10000,
      }),
    ]);
    const merch = (o: (typeof current)[number]) =>
      o.snapshots.reduce((s, x) => s + x.price * x.quantity, 0);
    const byStatus: Record<string, number> = {};
    for (const o of current) byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
    const delivered = (rows: typeof current) =>
      rows
        .filter((o) => o.status === 'DELIVERED')
        .reduce((s, o) => s + merch(o), 0);
    const sold = (rows: typeof current) =>
      rows
        .filter((o) => !NOT_SOLD.includes(o.status))
        .reduce((s, o) => s + merch(o), 0);
    const orders = current.length;
    return {
      tool: 'overview',
      days,
      data: {
        orders,
        previousOrders: previous.length,
        byStatus,
        /** Giá trị các đơn chưa hủy/hoàn (kể cả đang giao) */
        orderValue: sold(current),
        previousOrderValue: sold(previous),
        deliveredRevenue: delivered(current),
        previousDeliveredRevenue: delivered(previous),
      },
      links: [
        { label: 'Phân tích bán hàng', to: '/seller/analytics' },
        { label: 'Đơn hàng', to: '/seller/orders' },
      ],
    };
  }

  private async shopSla(shopId: number): Promise<ShopSla> {
    const s = await this.prisma.shopSetting.findUnique({
      where: { sellerId: shopId },
      select: { confirmHours: true, handoverHours: true },
    });
    return s ?? DEFAULT_SLA;
  }

  private async slaCounts(shopId: number) {
    const [orders, sla] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          createdById: shopId,
          deletedAt: null,
          status: { in: ['PENDING_CONFIRMATION', 'PENDING_PICKUP'] },
        },
        select: {
          id: true,
          status: true,
          createdAt: true,
          history: { select: { newStatus: true, createdAt: true } },
        },
        orderBy: { createdAt: 'asc' },
        take: 500,
      }),
      this.shopSla(shopId),
    ]);
    const now = new Date();
    const rows = orders.map((o) => ({
      id: o.id,
      status: o.status,
      sla: orderSla(o, now, sla),
    }));
    const count = (kind: 'CONFIRM' | 'HANDOVER', state: 'SOON' | 'OVERDUE') =>
      rows.filter((r) => r.sla?.kind === kind && r.sla.state === state).length;
    return {
      rows,
      confirmOverdue: count('CONFIRM', 'OVERDUE'),
      confirmSoon: count('CONFIRM', 'SOON'),
      handoverOverdue: count('HANDOVER', 'OVERDUE'),
      handoverSoon: count('HANDOVER', 'SOON'),
    };
  }

  async ordersAttention(shopId: number, days: number): Promise<ToolResult> {
    const c = await this.slaCounts(shopId);
    const urgent = c.rows
      .filter((r) => r.sla && r.sla.state !== 'OK')
      .sort((a, b) => a.sla!.deadline.getTime() - b.sla!.deadline.getTime())
      .slice(0, 8);
    return {
      tool: 'orders_attention',
      days,
      data: {
        pendingConfirmation: c.rows.filter(
          (r) => r.status === 'PENDING_CONFIRMATION',
        ).length,
        pendingPickup: c.rows.filter((r) => r.status === 'PENDING_PICKUP')
          .length,
        overdue: c.confirmOverdue + c.handoverOverdue,
        soon: c.confirmSoon + c.handoverSoon,
        urgentOrders: urgent.map((r) => ({
          orderId: r.id,
          status: r.status,
          deadline: r.sla!.deadline.toISOString(),
          state: r.sla!.state,
        })),
      },
      links: [
        {
          label: 'Đơn chờ xác nhận',
          to: '/seller/orders?status=PENDING_CONFIRMATION',
        },
        ...urgent.slice(0, 3).map((r) => ({
          label: `Đơn #${r.id}`,
          to: `/seller/orders/${r.id}`,
        })),
      ],
    };
  }

  /** Số lượng bán theo SKU trong `days` ngày (đơn chưa hủy/hoàn) */
  private async soldBySku(shopId: number, days: number) {
    const rows = await this.prisma.productSKUSnapshot.findMany({
      where: {
        order: {
          createdById: shopId,
          deletedAt: null,
          status: { notIn: NOT_SOLD },
          createdAt: { gte: new Date(Date.now() - days * DAY) },
        },
      },
      select: {
        skuId: true,
        orderId: true,
        quantity: true,
        price: true,
        lineTotal: true,
        productName: true,
        skuValue: true,
        sku: { select: { productId: true } },
      },
      take: 20_000,
    });
    const map = new Map<
      number,
      {
        quantity: number;
        revenue: number;
        orders: Set<number>;
        name: string;
        productId: number;
      }
    >();
    for (const r of rows) {
      const cur = map.get(r.skuId) ?? {
        quantity: 0,
        revenue: 0,
        orders: new Set<number>(),
        name: `${r.productName} (${r.skuValue})`,
        productId: r.sku.productId,
      };
      cur.quantity += r.quantity;
      cur.revenue += lineAmount(r);
      cur.orders.add(r.orderId);
      map.set(r.skuId, cur);
    }
    return map;
  }

  async topProducts(shopId: number, days: number): Promise<ToolResult> {
    const sold = await this.soldBySku(shopId, days);
    const items = [...sold.values()]
      .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
      .slice(0, 8)
      .map((s) => ({
        name: s.name,
        quantity: s.quantity,
        revenue: s.revenue,
        orders: s.orders.size,
        productId: s.productId,
      }));
    return {
      tool: 'top_products',
      days,
      data: { items, skusSold: sold.size },
      links: [
        { label: 'Phân tích bán hàng', to: '/seller/analytics' },
        ...items.slice(0, 2).map((p) => ({
          label: p.name,
          to: `/seller/products/${p.productId}/edit`,
        })),
      ],
    };
  }

  private async stockSignals(shopId: number): Promise<StockSignal[]> {
    const [skus, sold] = await Promise.all([
      this.prisma.sKU.findMany({
        where: {
          deletedAt: null,
          product: { createdById: shopId, deletedAt: null },
        },
        select: {
          id: true,
          value: true,
          stock: true,
          lowStockThreshold: true,
          productId: true,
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
        take: 5000,
      }),
      this.soldBySku(shopId, SIGNAL_WINDOW_DAYS),
    ]);
    return skus.map((k) => ({
      skuId: k.id,
      productId: k.productId,
      name: `${k.product.translations[0]?.name ?? `Sản phẩm #${k.productId}`} (${k.value})`,
      stock: k.stock,
      lowStockThreshold: k.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD,
      sold: sold.get(k.id)?.quantity ?? 0,
      windowDays: SIGNAL_WINDOW_DAYS,
    }));
  }

  async inventory(shopId: number, days: number): Promise<ToolResult> {
    const signals = await this.stockSignals(shopId);
    const withDays = signals.map((s) => ({
      ...s,
      daysLeft: s.stock <= 0 ? 0 : daysOfStock(s),
    }));
    const out = withDays.filter((s) => s.stock <= 0);
    // "Sắp hết" theo đúng ngưỡng của SKU như trang Kho (mặc định 5), không theo số ngày bán còn lại
    const low = withDays.filter(
      (s) =>
        s.stock > 0 &&
        s.stock <= (s.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD),
    );
    const items = [
      ...out.filter((s) => s.sold > 0),
      ...low.sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0)),
      ...out.filter((s) => s.sold === 0),
    ]
      .slice(0, 8)
      .map((s) => ({
        name: s.name,
        stock: s.stock,
        soldLast14Days: s.sold,
        daysLeft: s.daysLeft,
        productId: s.productId,
      }));
    return {
      tool: 'inventory',
      days,
      data: {
        totalSkus: signals.length,
        outOfStock: out.length,
        lowStock: low.length,
        items,
      },
      links: [{ label: 'Quản lý tồn kho', to: '/seller/inventory' }],
    };
  }

  private async returnCounts(shopId: number) {
    const open = await this.prisma.returnRequest.findMany({
      where: {
        shopId,
        status: {
          in: [
            'REQUESTED',
            'APPROVED',
            'SHIPPING_BACK',
            'RECEIVED',
            'DISPUTED',
          ],
        },
      },
      select: {
        id: true,
        orderId: true,
        status: true,
        createdAt: true,
        reason: true,
        refundAmount: true,
      },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    // Hạn shop phản hồi = lúc gửi yêu cầu + SHOP_RESPONSE_HOURS, như trang Trả hàng.
    // (deadlineAt là hạn trả hàng của người mua, không phải hạn của shop.)
    const respondBy = (r: { createdAt: Date }) =>
      new Date(r.createdAt.getTime() + SHOP_RESPONSE_HOURS * 3_600_000);
    const soon = Date.now() + DAY;
    const dueSoon = open.filter(
      (r) => r.status === 'REQUESTED' && respondBy(r).getTime() <= soon,
    );
    return { open, dueSoon, respondBy };
  }

  async returns(shopId: number, days: number): Promise<ToolResult> {
    const { open, dueSoon, respondBy } = await this.returnCounts(shopId);
    return {
      tool: 'returns',
      days,
      data: {
        open: open.length,
        dueSoon: dueSoon.length,
        disputed: open.filter((r) => r.status === 'DISPUTED').length,
        items: open.slice(0, 8).map((r) => ({
          returnId: r.id,
          orderId: r.orderId,
          status: r.status,
          reason: r.reason,
          refundAmount: r.refundAmount,
          shopRespondBy:
            r.status === 'REQUESTED' ? respondBy(r).toISOString() : null,
        })),
      },
      links: [{ label: 'Yêu cầu trả hàng', to: '/seller/returns' }],
    };
  }

  async financeTool(shopId: number, days: number): Promise<ToolResult> {
    const s = await this.finance.summary(shopId);
    return {
      tool: 'finance',
      days,
      data: {
        balance: s.balance,
        available: s.available,
        held: s.held,
        heldOrders: s.heldOrders,
        nextReleaseAt: s.nextReleaseAt,
        pendingWithdrawal: s.pendingWithdrawal,
        payingWithdrawal: s.payingWithdrawal,
        minWithdrawal: s.minWithdrawal,
        totalRevenue: s.totalRevenue,
        totalWithdrawn: s.totalWithdrawn,
      },
      links: [{ label: 'Tài chính', to: '/seller/finance' }],
    };
  }

  async suggestionInput(shopId: number): Promise<SuggestionInput> {
    const now = Date.now();
    const since = new Date(now - 30 * DAY);
    const prevSince = new Date(now - 60 * DAY);
    const metricsSelect = {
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
    } as const;
    const [sla, stocks, ret, cur, prev, sla2] = await Promise.all([
      this.slaCounts(shopId),
      this.stockSignals(shopId),
      this.returnCounts(shopId),
      this.prisma.order.findMany({
        where: {
          createdById: shopId,
          deletedAt: null,
          createdAt: { gte: since },
        },
        select: metricsSelect,
        take: 5000,
      }),
      this.prisma.order.findMany({
        where: {
          createdById: shopId,
          deletedAt: null,
          createdAt: { gte: prevSince, lt: since },
        },
        select: metricsSelect,
        take: 5000,
      }),
      this.shopSla(shopId),
    ]);
    return {
      confirmOverdue: sla.confirmOverdue,
      confirmSoon: sla.confirmSoon,
      handoverOverdue: sla.handoverOverdue,
      handoverSoon: sla.handoverSoon,
      stocks,
      openReturns: ret.open.length,
      returnsDueSoon: ret.dueSoon.length,
      cancelRate: operationMetrics(cur, sla2).shopCancelRate,
      previousCancelRate: operationMetrics(prev, sla2).shopCancelRate,
    };
  }
}
