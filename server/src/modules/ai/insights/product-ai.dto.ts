import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class AskProductDto extends createZodDto(
  z.object({ question: z.string().trim().min(2).max(300) }).strict(),
) {}

export class CompareProductsDto extends createZodDto(
  z.object({ ids: z.array(z.number().int().positive()).min(2).max(3) }).strict(),
) {}

export class SizeAdviceDto extends createZodDto(
  z
    .object({
      heightCm: z.number().min(100).max(220),
      weightKg: z.number().min(25).max(200),
      footLengthCm: z.number().min(15).max(35).optional(),
      fit: z.enum(['om', 'vua', 'rong']).optional(),
      /** Phân loại size đang xem ("Cỡ giày", "Vòng eo"…); thiếu thì tự tìm theo tên */
      variantId: z.number().int().positive().optional(),
    })
    .strict(),
) {}

export class RecommendationsDto extends createZodDto(
  z
    .object({
      recentIds: z.array(z.number().int().positive()).max(20).default([]),
      limit: z.number().int().min(4).max(24).optional(),
    })
    .strict(),
) {}

export class SemanticSearchDto extends createZodDto(
  z.object({
    q: z.string().trim().min(2).max(200),
    limit: z.coerce.number().int().min(1).max(24).optional(),
  }),
) {}

export class VisualSearchDto extends createZodDto(
  z
    .object({
      /** Ảnh đã thu nhỏ ở trình duyệt (data URL hoặc base64 JPEG/PNG/WebP) */
      imageBase64: z.string().min(100).max(4_500_000),
      /** Gợi ý thêm bằng chữ, vd. "túi", "màu nâu" */
      hint: z.string().trim().max(80).optional(),
    })
    .strict(),
) {}
