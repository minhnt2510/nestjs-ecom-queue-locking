import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

// ── Create Post ────────────────────────────────────────────────────────────
export const createSellerPostSchema = z.object({
  type: z
    .enum(['NEW_PRODUCT', 'ANNOUNCEMENT', 'STORY'])
    .default('ANNOUNCEMENT'),
  content: z.string().min(1).max(2000),
  images: z.array(z.string().url()).max(5).default([]),
  productId: z.number().int().positive().optional(),
  /** GĐ7.5: tối đa 6 sản phẩm trong bài */
  productIds: z.array(z.number().int().positive()).max(6).optional(),
  /** GĐ7.5: hẹn giờ đăng (tương lai, tối đa 30 ngày); bỏ trống = đăng ngay */
  publishAt: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Ngày giờ không hợp lệ')
    .optional(),
});
export class CreateSellerPostDto extends createZodDto(createSellerPostSchema) {}

// ── Update Post ────────────────────────────────────────────────────────────
export const updateSellerPostSchema = z.object({
  type: z.enum(['NEW_PRODUCT', 'ANNOUNCEMENT', 'STORY']).optional(),
  content: z.string().min(1).max(2000).optional(),
  images: z.array(z.string().url()).max(5).optional(),
  productId: z.number().int().positive().nullable().optional(),
  productIds: z.array(z.number().int().positive()).max(6).optional(),
  /** Chỉ đổi được khi bài chưa đăng; null = đăng ngay */
  publishAt: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Ngày giờ không hợp lệ')
    .nullable()
    .optional(),
  isPinned: z.boolean().optional(),
});

/** GĐ7.6: người mua bấm vào sản phẩm trong bài đăng */
export const postClickSchema = z
  .object({ productId: z.number().int().positive().optional() })
  .strict();
export class PostClickDto extends createZodDto(postClickSchema) {}
export class UpdateSellerPostDto extends createZodDto(updateSellerPostSchema) {}

// ── Post Response ──────────────────────────────────────────────────────────
export const sellerPostResponseSchema = z.object({
  id: z.number(),
  sellerId: z.number(),
  type: z.enum(['NEW_PRODUCT', 'ANNOUNCEMENT', 'STORY']),
  content: z.string(),
  images: z.array(z.string()),
  productId: z.number().nullable(),
  isPinned: z.boolean().optional(),
  likesCount: z.number().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
  seller: z.object({
    id: z.number(),
    shopName: z.string().nullable(),
    name: z.string(),
    avatar: z.string().nullable(),
    shopSetting: z
      .object({
        logo: z.string().nullable(),
        banner: z.string().nullable(),
      })
      .nullable(),
    _count: z.object({ sellerFollowers: z.number() }).optional(),
  }),
  product: z
    .object({
      id: z.number(),
      basePrice: z.number(),
      translations: z.array(z.object({ name: z.string() })),
      skus: z.array(z.object({ images: z.any(), price: z.number() })),
    })
    .nullable(),
  isFollowing: z.boolean().optional(),
});
export class SellerPostResponseDto extends createZodDto(
  sellerPostResponseSchema,
) {}

// ── Feed Response ──────────────────────────────────────────────────────────
export const feedResponseSchema = z.object({
  data: z.array(sellerPostResponseSchema),
  nextCursor: z.number().nullable(),
  hasMore: z.boolean(),
});
export class FeedResponseDto extends createZodDto(feedResponseSchema) {}

// ── Follow Response ────────────────────────────────────────────────────────
export const followResponseSchema = z.object({
  following: z.boolean(),
  followersCount: z.number(),
});
export class FollowResponseDto extends createZodDto(followResponseSchema) {}

// ── Explore Seller Response ────────────────────────────────────────────────
export const exploreSellerSchema = z.object({
  id: z.number(),
  shopName: z.string().nullable(),
  name: z.string(),
  avatar: z.string().nullable(),
  shopSetting: z
    .object({
      logo: z.string().nullable(),
      banner: z.string().nullable(),
      description: z.string().nullable(),
    })
    .nullable(),
  _count: z.object({
    sellerFollowers: z.number(),
    createdProducts: z.number(),
  }),
  isFollowing: z.boolean(),
});
export class ExploreSellerDto extends createZodDto(exploreSellerSchema) {}
