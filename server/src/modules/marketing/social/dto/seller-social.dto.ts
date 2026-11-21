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
  content: z.string(),
  images: z.array(z.string()),
  /** Sản phẩm gắn với bài (thứ tự như productIds) */
  productIds: z.array(z.number()),
  products: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      price: z.number(),
      image: z.string().nullable(),
    }),
  ),
  likesCount: z.number(),
  commentsCount: z.number().optional(),
  liked: z.boolean().optional(),
  deletedAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  seller: z.object({
    id: z.number(),
    name: z.string(),
    avatar: z.string().nullable(),
    shop: z
      .object({
        name: z.string(),
        logo: z.string().nullable(),
        banner: z.string().nullable(),
      })
      .nullable(),
    _count: z.object({ followers: z.number() }).optional(),
  }),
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
  isFollowingEmpty: z.boolean().optional(),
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
  shop: z
    .object({
      logo: z.string().nullable(),
      banner: z.string().nullable(),
      description: z.string().nullable(),
    })
    .nullable(),
  _count: z.object({
    followers: z.number(),
    products: z.number(),
  }),
  isFollowing: z.boolean(),
});
export class ExploreSellerDto extends createZodDto(exploreSellerSchema) {}

// ── Bình luận bài đăng ───────────────────────────────────────────────────────
export const createPostCommentSchema = z
  .object({ content: z.string().trim().min(1).max(500) })
  .strict();
export class CreatePostCommentDto extends createZodDto(
  createPostCommentSchema,
) {}
