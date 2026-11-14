import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

export const updateAutomationSchema = z
  .object({
    autoConfirmEnabled: z.boolean().optional(),
    /** null = không giới hạn giá trị đơn */
    autoConfirmMaxAmount: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
    autoConfirmSkipRisky: z.boolean().optional(),
    autoConfirmCreateShipment: z.boolean().optional(),
    markdownEnabled: z.boolean().optional(),
    markdownIdleDays: z.number().int().min(1).max(365).optional(),
    markdownPercent: z.number().int().min(5).max(70).optional(),
    markdownDurationDays: z.number().int().min(1).max(30).optional(),
    lowStockEnabled: z.boolean().optional(),
  })
  .strict();
export class UpdateAutomationDto extends createZodDto(updateAutomationSchema) {}
