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

const slotInput = z
  .object({
    label: z.string().trim().max(60).nullable().optional(),
    startAt: date,
    endAt: date,
  })
  .strict();

/** Admin tạo chiến dịch (A5 — Codex dùng cho API Admin). */
export const createCampaignSchema = z
  .object({
    slug: z.enum(CAMPAIGN_SLUGS),
    name: z.string().trim().min(3).max(120),
    description: z.string().trim().max(2000).nullable().optional(),
    bannerUrl: z.string().trim().max(500).nullable().optional(),
    registerStartAt: date,
    registerEndAt: date,
    startAt: date,
    endAt: date,
    minDiscountPercent: z.number().int().min(0).max(90).optional(),
    maxPrice: z.number().int().positive().nullable().optional(),
    categoryIds: z.array(z.number().int().positive()).max(50).optional(),
    maxSkusPerShop: z.number().int().min(1).max(500).optional(),
    maxQuotaPerSku: z.number().int().min(1).max(100_000).optional(),
    perUserLimit: z.number().int().min(1).max(100).optional(),
    slots: z.array(slotInput).max(24).optional(),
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

const slotSchema = z.object({
  id: z.number(),
  label: z.string().nullable(),
  startAt: z.coerce.string(),
  endAt: z.coerce.string(),
});

const campaignBase = z.object({
  id: z.number(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  bannerUrl: z.string().nullable(),
  status: statusEnum,
  registerStartAt: z.coerce.string(),
  registerEndAt: z.coerce.string(),
  startAt: z.coerce.string(),
  endAt: z.coerce.string(),
  minDiscountPercent: z.number(),
  maxPrice: z.number().nullable(),
  categoryIds: z.array(z.number()),
  maxSkusPerShop: z.number(),
  maxQuotaPerSku: z.number(),
  perUserLimit: z.number(),
  cancelReason: z.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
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
  originalPrice: z.number(),
  status: regStatusEnum,
  reviewNote: z.string().nullable(),
  reviewedAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  slot: slotSchema,
  sku: z.object({
    id: z.number(),
    value: z.string(),
    price: z.number(),
    stock: z.number(),
    images: z.any(),
    product: z.object({
      id: z.number(),
      translations: z.array(z.object({ name: z.string() })),
    }),
  }),
  campaign: z
    .object({
      id: z.number(),
      name: z.string(),
      slug: z.string(),
      status: statusEnum,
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
