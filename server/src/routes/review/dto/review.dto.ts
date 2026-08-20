import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const createReviewSchema = z
  .object({
    rating: z.number().int().min(1).max(5),
    content: z.string().trim().min(2).max(1000),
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
  user: reviewUserSchema,
});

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
export class MyReviewResponseDto extends createZodDto(myReviewResponseSchema) {}
