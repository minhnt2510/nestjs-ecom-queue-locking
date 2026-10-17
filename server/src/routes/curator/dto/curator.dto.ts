import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const text = (max: number) => z.string().trim().max(max);

/** Đăng ký / gửi lại hồ sơ curator */
export const registerCuratorSchema = z
  .object({
    displayName: text(60).min(2),
    socialChannel: text(200).optional(),
    niche: text(100).optional(),
    bio: text(500).optional(),
  })
  .strict();
export class RegisterCuratorDto extends createZodDto(registerCuratorSchema) {}

export const updateCuratorSchema = registerCuratorSchema.partial().strict();
export class UpdateCuratorDto extends createZodDto(updateCuratorSchema) {}

/** Thêm sản phẩm vào tủ hàng */
export const addShowcaseItemSchema = z
  .object({
    productId: z.number().int().positive(),
    curatorNote: text(300).optional(),
  })
  .strict();
export class AddShowcaseItemDto extends createZodDto(addShowcaseItemSchema) {}

export const updateShowcaseItemSchema = z.object({ curatorNote: text(300).nullable() }).strict();
export class UpdateShowcaseItemDto extends createZodDto(updateShowcaseItemSchema) {}

/** Sắp xếp lại tủ hàng: danh sách productId theo thứ tự mới */
export const reorderShowcaseSchema = z.object({ productIds: z.array(z.number().int().positive()).max(100) }).strict();
export class ReorderShowcaseDto extends createZodDto(reorderShowcaseSchema) {}

/** Admin từ chối / tạm khoá hồ sơ */
export const reviewCuratorSchema = z.object({ reason: text(300).min(3) }).strict();
export class ReviewCuratorDto extends createZodDto(reviewCuratorSchema) {}
