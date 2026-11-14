import { z } from 'zod';
const target = z.enum(['products', 'orders']);
const evidence = z.object({
  id: z.string(),
  title: z.string(),
  values: z.record(z.string(), z.union([z.string(), z.number(), z.null()])),
  target,
  signal: z.boolean(),
  source: z.enum(['orders', 'catalog']).optional(),
  scope: z.enum(['period', 'current']).optional(),
});
const metrics = z.object({
  total: z.number(),
  statuses: z.record(z.string(), z.number()),
  delivered: z.number(),
  deliveredValue: z.number(),
  averageDeliveredValue: z.number().nullable(),
  cancelled: z.number(),
  returned: z.number(),
  cancelRatio: z.number().nullable(),
  returnRatio: z.number().nullable(),
  sales: z.array(
    z.object({
      skuId: z.number(),
      name: z.string(),
      quantity: z.number(),
      value: z.number(),
    }),
  ),
});
export const snapshotSchema = z.object({
  rulesVersion: z.number().optional(),
  timezone: z.string().optional(),
  dataQuality: z.enum(['INCOMPLETE', 'NO_ACTIVITY', 'AVAILABLE']).optional(),
  question: z.string().optional(),
  parentReportId: z.string().optional(),
  previousTurns: z
    .array(z.object({ question: z.string(), answer: z.unknown() }))
    .optional(),
  readiness: z
    .array(z.object({ productId: z.number(), issues: z.array(z.string()) }))
    .optional(),
  days: z.number(),
  capturedAt: z.string(),
  daily: z
    .array(
      z.object({
        date: z.string(),
        previousDate: z.string(),
        orders: z.number(),
        previousOrders: z.number(),
        value: z.number(),
        previousValue: z.number(),
      }),
    )
    .optional(),
  range: z.object({
    start: z.string(),
    end: z.string(),
    previousStart: z.string(),
  }),
  current: metrics,
  previous: metrics,
  changePercent: z.number().nullable(),
  stock: z.number(),
  evidence: z.array(evidence),
  topProducts: z.array(
    z.object({
      productId: z.number(),
      name: z.string(),
      quantity: z.number(),
      value: z.number(),
    }),
  ),
  excludedOrders: z.number(),
  warnings: z.array(z.string()),
});
export const overviewSchema = snapshotSchema.extend({
  capability: z.object({
    configured: z.boolean(),
    available: z.boolean(),
    estimatedVnd: z.number().nullable(),
    budgetVnd: z.number(),
    reservedVnd: z.number(),
    remainingVnd: z.number(),
    model: z.string(),
    note: z.string(),
  }),
});
const finding = z.object({
  text: z.string(),
  evidenceIds: z.array(z.string()),
});
export const reportSchema = z.object({
  id: z.string(),
  shopId: z.number(),
  createdById: z.number(),
  days: z.number(),
  requestKey: z.string(),
  rulesVersion: z.number(),
  status: z.enum(['QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'UNKNOWN']),
  snapshot: snapshotSchema,
  result: z
    .object({
      summary: finding,
      findings: z.array(finding),
      actions: z.array(
        z.object({
          title: z.string(),
          reason: z.string(),
          evidenceIds: z.array(z.string()),
          target,
        }),
      ),
      limitations: z.array(z.string()),
    })
    .nullable(),
  model: z.string(),
  estimatedVnd: z.number(),
  usage: z.unknown().nullable(),
  providerRequestId: z.string().nullable(),
  error: z.string().nullable(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  createdAt: z.string(),
});
export const detailSchema = reportSchema.extend({
  actions: z.array(
    z.object({
      id: z.string(),
      reportId: z.string(),
      title: z.string(),
      reason: z.string(),
      evidenceIds: z.array(z.string()),
      target,
      status: z.enum(['TODO', 'DONE', 'SKIPPED']),
      updatedAt: z.string(),
      acceptedAt: z.string().nullable(),
      completedAt: z.string().nullable(),
      steps: z.array(z.object({ text: z.string(), done: z.boolean() })),
      revision: z.number(),
    }),
  ),
});
export const listSchema = z.object({
  items: z.array(
    reportSchema
      .pick({
        id: true,
        days: true,
        createdAt: true,
        status: true,
        error: true,
      })
      .extend({ question: z.string().nullable() }),
  ),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});
