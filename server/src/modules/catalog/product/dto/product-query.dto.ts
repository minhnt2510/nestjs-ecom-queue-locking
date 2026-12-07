import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const productListQuerySchema = z.object({
  brandId: z.coerce.number().int().positive().optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  sellerId: z.coerce.number().int().positive().optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  keyword: z.string().optional(),
  /** Tìm bằng AI: nhiều cụm từ khóa cách nhau dấu phẩy, sản phẩm khớp ít nhất một cụm (vd. `kính râm,dép,đồ bơi`). */
  anyKeyword: z.string().max(300).optional(),
  /** UC06: chỉ lấy sản phẩm có điểm đánh giá trung bình từ mức này trở lên (1–5 sao). */
  minRating: z.coerce.number().min(1).max(5).optional(),
  /** Chỉ lấy các sản phẩm có id trong danh sách, cách nhau dấu phẩy (tối đa 48), vd. `12,15,40`. */
  ids: z.string().regex(/^\d+(,\d+)*$/).max(400).optional(),
  sortBy: z.enum(['price', 'createdAt']).optional().default('createdAt'),
  order: z.enum(['asc', 'desc']).optional().default('desc'),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(48).optional().default(12),
  isFlashSale: z.coerce.boolean().optional(),
  /**
   * GĐ5.5: lọc theo thuộc tính, dạng `code:giá trị` cách nhau dấu `;` — ví dụ `chat_lieu:Cotton;chong_nuoc:true;size:6-8`
   * (SELECT/TEXT so khớp chính xác, BOOLEAN true/false, NUMBER một số hoặc khoảng `min-max`).
   */
  attrs: z.string().max(500).optional(),
});

export class ProductListQueryDto extends createZodDto(productListQuerySchema) {}
