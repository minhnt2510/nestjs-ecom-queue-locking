import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const performanceQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(30),
});
export class PerformanceQueryDto extends createZodDto(performanceQuerySchema) {}

export const programReportSchema = z.object({
  days: z.number(),
  programs: z.array(
    z.object({
      promotionId: z.number(),
      name: z.string(),
      type: z.enum(['VOUCHER', 'DISCOUNT', 'FLASH_SALE', 'COMBO']),
      campaignName: z.string().nullable(),
      orders: z.number(),
      revenue: z.number(),
      discount: z.number(),
      newBuyers: z.number(),
      returningBuyers: z.number(),
    }),
  ),
  posts: z.array(
    z.object({ postId: z.number(), orders: z.number(), revenue: z.number() }),
  ),
});
export class ProgramReportDto extends createZodDto(programReportSchema) {}
