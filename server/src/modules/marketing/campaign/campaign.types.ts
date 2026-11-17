import {
  type CampaignRegistrationStatus,
  type Prisma,
} from '../../../../generated/prisma/client.js';

export interface CampaignSlotInput {
  label?: string | null;
  startAt: Date;
  endAt: Date;
}

export interface CampaignInput {
  slug: string;
  name: string;
  description?: string | null;
  bannerUrl?: string | null;
  registerStartAt: Date;
  registerEndAt: Date;
  startAt: Date;
  endAt: Date;
  minDiscountPercent?: number;
  maxPrice?: number | null;
  categoryIds?: number[];
  maxSkusPerShop?: number;
  maxQuotaPerSku?: number;
  perUserLimit?: number;
  /** Rỗng/không gửi = một khung giờ bằng cả chiến dịch */
  slots?: CampaignSlotInput[];
}

export interface CampaignFilter {
  status?: 'DRAFT' | 'UPCOMING' | 'RUNNING' | 'ENDED' | 'CANCELLED';
  slug?: string;
  page?: number;
  limit?: number;
}

export interface RegisterInput {
  slotId: number;
  skuId: number;
  campaignPrice: number;
  quota: number;
}

export const ACTIVE_REG: CampaignRegistrationStatus[] = ['PENDING', 'APPROVED'];

export const registrationInclude = {
  slot: { select: { id: true, label: true, startAt: true, endAt: true } },
  sku: {
    select: {
      id: true,
      value: true,
      price: true,
      stock: true,
      images: true,
      product: {
        select: {
          id: true,
          translations: {
            select: { name: true },
            take: 1,
            orderBy: { languageId: 'asc' as const },
          },
        },
      },
    },
  },
} satisfies Prisma.CampaignRegistrationInclude;
