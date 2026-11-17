import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const reconcileCheckSchema = z.object({
  key: z.string(),
  title: z.string(),
  description: z.string(),
  /** ERROR: số liệu lệch cần điều tra · TODO: việc đang chờ người xử lý */
  severity: z.enum(['ERROR', 'TODO']),
  count: z.number(),
  amount: z.number().nullable(),
  items: z.array(
    z.object({
      label: z.string(),
      detail: z.string(),
      link: z.string().nullable(),
    }),
  ),
});

const reconciliationReportSchema = z.object({
  generatedAt: z.string(),
  ok: z.boolean(),
  problems: z.number(),
  todos: z.number(),
  checks: z.array(reconcileCheckSchema),
});

export class ReconciliationReportDto extends createZodDto(
  reconciliationReportSchema,
) {}
