import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const analyticsOverviewResponseSchema = z.object({
  orders: z.object({
    total: z.number(),
    delivered: z.number(),
    cancelled: z.number(),
    returned: z.number(),
    pending: z.number(),
  }),
  revenue: z.object({
    delivered: z.number(),
    pending: z.number(),
  }),
  rating: z.object({
    average: z.number(),
    count: z.number(),
  }),
  topProducts: z.array(
    z.object({
      productId: z.number(),
      name: z.string(),
      sales: z.number(),
      revenue: z.number(),
    }),
  ),
  alerts: z.array(
    z.object({
      type: z.string(),
      message: z.string(),
    }),
  ),
});

export class AnalyticsOverviewResponseDto extends createZodDto(
  analyticsOverviewResponseSchema,
) {}

const adminDashboardResponseSchema = z.object({
  period: z.object({
    days: z.number(),
    startDate: z.coerce.string(),
    endDate: z.coerce.string(),
  }),
  kpis: z.object({
    users: z.object({
      total: z.number(),
      active: z.number(),
      blocked: z.number(),
      sellers: z.number(),
    }),
    catalog: z.object({
      total: z.number(),
      public: z.number(),
      pendingModeration: z.number(),
    }),
    orders: z.object({
      total: z.number(),
      pendingConfirmation: z.number(),
      pendingPickup: z.number(),
      pendingDelivery: z.number(),
      delivered: z.number(),
      cancelled: z.number(),
      returned: z.number(),
    }),
    revenue: z.object({ delivered: z.number(), pending: z.number() }),
  }),
  queue: z.object({
    pendingConfirmation: z.number(),
    pendingPickup: z.number(),
    pendingModeration: z.number(),
    pendingWithdrawals: z.number(),
    newSellers: z.number(),
    lowStock: z.number(),
  }),
  series: z.array(
    z.object({
      date: z.string(),
      revenue: z.number(),
      ordersCreated: z.number(),
      deliveredOrders: z.number(),
    }),
  ),
  recentOrders: z.array(
    z.object({
      id: z.number(),
      status: z.string(),
      paymentMethod: z.string(),
      createdAt: z.coerce.string(),
      customerName: z.string(),
      itemCount: z.number(),
      total: z.number(),
    }),
  ),
  topProducts: z.array(
    z.object({
      productId: z.number().nullable(),
      name: z.string(),
      sales: z.number(),
      revenue: z.number(),
    }),
  ),
  newSellers: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      email: z.string(),
      shopName: z.string().nullable(),
      createdAt: z.coerce.string(),
    }),
  ),
  lowStockItems: z.array(
    z.object({
      productId: z.number(),
      productName: z.string(),
      skuValue: z.string(),
      stock: z.number(),
    }),
  ),
});

export class AdminDashboardResponseDto extends createZodDto(
  adminDashboardResponseSchema,
) {}
