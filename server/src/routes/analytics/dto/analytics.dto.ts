import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const analyticsOverviewResponseSchema = z.object({
  views: z.object({
    total: z.number(),
    series: z.array(
      z.object({
        date: z.coerce.string(),
        views: z.number(),
      }),
    ),
  }),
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
  conversionRate: z.number(),
  rating: z.object({
    average: z.number(),
    count: z.number(),
  }),
  topProducts: z.array(
    z.object({
      productId: z.number(),
      name: z.string(),
      views: z.number(),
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

export class AnalyticsOverviewResponseDto extends createZodDto(analyticsOverviewResponseSchema) {}
