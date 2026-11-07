import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

/** Ảnh đã tải lên qua POST /media/evidence: đường dẫn nội bộ /uploads/... hoặc URL https (S3). */
const reviewImageUrl = z
  .string()
  .max(500)
  .refine((u) => u.startsWith('/uploads/') || u.startsWith('https://'), 'Ảnh đánh giá không hợp lệ');

const createReviewSchema = z
  .object({
    rating: z.number().int().min(1).max(5),
    content: z.string().trim().min(2).max(1000),
    /** UC16: tối đa 5 ảnh thực tế của sản phẩm */
    images: z.array(reviewImageUrl).max(5).optional().default([]),
  })
  .strict();

const reviewUserSchema = z.object({
  id: z.number(),
  name: z.string(),
  avatar: z.string().nullable(),
});

const reviewResponseSchema = z.object({
  id: z.number(),
  rating: z.number(),
  content: z.string(),
  productId: z.number(),
  userId: z.number(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  replyContent: z.string().nullable().optional(),
  repliedAt: z.coerce.string().nullable().optional(),
  images: z.array(z.string()).optional(),
  user: reviewUserSchema,
});

const manageReviewResponseSchema = z.object({
  id: z.number(),
  rating: z.number(),
  content: z.string(),
  productId: z.number(),
  userId: z.number(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  replyContent: z.string().nullable().optional(),
  repliedAt: z.coerce.string().nullable().optional(),
  images: z.array(z.string()).optional(),
  user: reviewUserSchema,
  product: z.object({
    id: z.number(),
    sku: z.string(),
    name: z.string(),
    image: z.string().nullable(),
  }),
});

const manageReviewListResponseSchema = z.object({
  data: z.array(manageReviewResponseSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

const reviewReplySchema = z
  .object({
    content: z.string().trim().min(1).max(1000),
  })
  .strict();

const reviewSummarySchema = z.object({
  average: z.number(),
  count: z.number(),
  distribution: z.object({
    1: z.number(),
    2: z.number(),
    3: z.number(),
    4: z.number(),
    5: z.number(),
  }),
});

const reviewListResponseSchema = z.object({
  data: z.array(reviewResponseSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
  summary: reviewSummarySchema,
});

const myReviewResponseSchema = z.object({
  id: z.number(),
  rating: z.number(),
  content: z.string(),
  productId: z.number(),
  createdAt: z.coerce.string(),
  images: z.array(z.string()).optional(),
  product: z.object({
    id: z.number(),
    sku: z.string(),
    name: z.string(),
    image: z.string().nullable(),
  }),
});

export class CreateReviewDto extends createZodDto(createReviewSchema) {}
export class ReviewResponseDto extends createZodDto(reviewResponseSchema) {}
export class ReviewListResponseDto extends createZodDto(reviewListResponseSchema) {}

/** "Khách hàng nói gì": tóm tắt đánh giá do AI viết. */
const reviewAiSummarySchema = z.object({
  status: z.enum(['READY', 'UPDATING', 'PENDING', 'NOT_ENOUGH']),
  reviewCount: z.number(),
  averageRating: z.number(),
  summary: z.string().nullable(),
  pros: z.array(z.string()),
  cons: z.array(z.string()),
  updatedAt: z.string().nullable(),
});
export class ReviewSummaryDto extends createZodDto(reviewAiSummarySchema) {}
export class MyReviewResponseDto extends createZodDto(myReviewResponseSchema) {}
export class ManageReviewListResponseDto extends createZodDto(manageReviewListResponseSchema) {}
export class ReviewReplyDto extends createZodDto(reviewReplySchema) {}
