import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

/** Ngày giờ ISO (giữ dạng chuỗi để sinh được OpenAPI; CampaignService đổi sang Date). */
const date = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Ngày giờ không hợp lệ');
const statusEnum = z.enum([
  'DRAFT',
  'UPCOMING',
  'RUNNING',
  'ENDED',
  'CANCELLED',
]);
const regStatusEnum = z.enum([
  'PENDING',
  'APPROVED',
  'REJECTED',
  'WITHDRAWN',
  'CANCELLED',
]);

/** Trang sự kiện có sẵn ở FE (`/events/<slug>`). */
export const CAMPAIGN_SLUGS = [
  'flash-sale',
  'deal-1k',
  'outlet',
  'freeship',
  'voucher',
  'coupon',
  'bogo',
  'zero-fee',
  'topup',
  'video',
  'live',
  'international',
  'loyalty',
] as const;

/** Admin tạo chiến dịch (A5 — Codex dùng cho API Admin). */
export const createCampaignSchema = z
  .object({
    slug: z.enum(CAMPAIGN_SLUGS),
    name: z.string().trim().min(3).max(120),
    bannerUrl: z.string().trim().max(500).nullable().optional(),
    registerEndAt: date,
    startAt: date,
    endAt: date,
    minDiscountPercent: z.number().int().min(0).max(90).optional(),
    perUserLimit: z.number().int().min(1).max(100).optional(),
  })
  .strict();
export class CreateCampaignDto extends createZodDto(createCampaignSchema) {}

export const updateCampaignSchema = createCampaignSchema.partial().strict();
export class UpdateCampaignDto extends createZodDto(updateCampaignSchema) {}

export const cancelCampaignSchema = z
  .object({ reason: z.string().trim().min(3).max(300) })
  .strict();
export class CancelCampaignDto extends createZodDto(cancelCampaignSchema) {}

export const reviewRegistrationSchema = z
  .object({
    decision: z.enum(['APPROVE', 'REJECT']),
    note: z.string().trim().max(300).nullable().optional(),
  })
  .strict()
  .refine((d) => d.decision !== 'REJECT' || !!d.note?.trim(), {
    path: ['note'],
    message: 'Từ chối cần lý do',
  });
export class ReviewRegistrationDto extends createZodDto(
  reviewRegistrationSchema,
) {}

export const campaignListQuerySchema = z.object({
  status: statusEnum.optional(),
  slug: z.string().trim().max(40).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export class CampaignListQueryDto extends createZodDto(
  campaignListQuerySchema,
) {}

/** v2: mỗi chiến dịch đúng một khung giờ = thời gian chiến dịch (id khung = id chiến dịch). */
const slotSchema = z.object({
  id: z.number(),
  campaignId: z.number().optional(),
  label: z.string().nullable(),
  startAt: z.coerce.string(),
  endAt: z.coerce.string(),
});

const campaignBase = z.object({
  id: z.number(),
  slug: z.string(),
  name: z.string(),
  bannerUrl: z.string().nullable(),
  status: statusEnum,
  registerEndAt: z.coerce.string(),
  startAt: z.coerce.string(),
  endAt: z.coerce.string(),
  minDiscountPercent: z.number(),
  perUserLimit: z.number(),
  createdAt: z.coerce.string(),
  slots: z.array(slotSchema),
});

export const campaignResponseSchema = campaignBase.extend({
  _count: z.object({ registrations: z.number() }).optional(),
});
export class CampaignResponseDto extends createZodDto(campaignResponseSchema) {}

export const campaignListResponseSchema = z.object({
  items: z.array(campaignResponseSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});
export class CampaignListResponseDto extends createZodDto(
  campaignListResponseSchema,
) {}

export const sellerCampaignSchema = campaignBase.extend({
  registrationOpen: z.boolean(),
  myRegistrations: z.record(z.string(), z.number()),
});
export class SellerCampaignDto extends createZodDto(sellerCampaignSchema) {}

export const registrationResponseSchema = z.object({
  id: z.number(),
  campaignId: z.number(),
  slotId: z.number(),
  sellerId: z.number(),
  productId: z.number(),
  skuId: z.number(),
  campaignPrice: z.number(),
  quota: z.number(),
  /** Giá gốc của SKU (tính từ SKU hiện tại) */
  originalPrice: z.number(),
  status: regStatusEnum,
  /** Flash sale tạo ra khi được duyệt */
  promotionId: z.number().nullable(),
  createdAt: z.coerce.string(),
  slot: slotSchema,
  sku: z.object({
    id: z.number(),
    value: z.string(),
    price: z.number(),
    stock: z.number(),
    image: z.string().nullable(),
    product: z.object({ id: z.number(), name: z.string() }),
  }),
  campaign: z
    .object({
      id: z.number(),
      name: z.string(),
      slug: z.string(),
      status: statusEnum,
      startAt: z.coerce.string(),
      endAt: z.coerce.string(),
    })
    .optional(),
});
export class CampaignRegistrationDto extends createZodDto(
  registrationResponseSchema,
) {}

export const registerSchema = z
  .object({
    slotId: z.number().int().positive(),
    skuId: z.number().int().positive(),
    campaignPrice: z.number().int().positive(),
    quota: z.number().int().positive(),
  })
  .strict();
export class RegisterCampaignDto extends createZodDto(registerSchema) {}

export const myRegistrationsQuerySchema = z.object({
  campaignId: z.coerce.number().int().positive().optional(),
});
export class MyRegistrationsQueryDto extends createZodDto(
  myRegistrationsQuerySchema,
) {}

export const publicCampaignSchema = z.object({
  id: z.number(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  bannerUrl: z.string().nullable(),
  status: statusEnum,
  startAt: z.coerce.string(),
  endAt: z.coerce.string(),
  slots: z.array(slotSchema.extend({ live: z.boolean() })),
  items: z.array(
    z.object({
      slotId: z.number(),
      productId: z.number(),
      skuId: z.number(),
      productName: z.string(),
      skuValue: z.string(),
      image: z.string().nullable(),
      price: z.number(),
      campaignPrice: z.number(),
      quota: z.number(),
      sold: z.number(),
    }),
  ),
});
export class PublicCampaignDto extends createZodDto(publicCampaignSchema) {}
