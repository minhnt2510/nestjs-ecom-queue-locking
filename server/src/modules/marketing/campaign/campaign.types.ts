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
  bannerUrl?: string | null;
  registerEndAt: Date;
  startAt: Date;
  endAt: Date;
  minDiscountPercent?: number;
  perUserLimit?: number;
}

export interface CampaignFilter {
  status?: 'DRAFT' | 'UPCOMING' | 'RUNNING' | 'ENDED' | 'CANCELLED';
  slug?: string;
  page?: number;
  limit?: number;
}

export interface RegisterInput {
  /** Giữ cho tương thích: khung giờ duy nhất có id = id chiến dịch */
  slotId?: number;
  skuId: number;
  campaignPrice: number;
  quota: number;
}

export const ACTIVE_REG: CampaignRegistrationStatus[] = ['PENDING', 'APPROVED'];

export const registrationInclude = {
  campaign: {
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
      startAt: true,
      endAt: true,
    },
  },
  sku: {
    select: {
      id: true,
      value: true,
      price: true,
      stock: true,
      image: true,
      product: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.CampaignRegistrationInclude;

/** Đăng ký trả ra API: thêm khung giờ (= chiến dịch), productId và giá gốc hiện tại của SKU như API cũ. */
export function shapeRegistration<
  R extends {
    campaign: { id: number; startAt: Date; endAt: Date };
    sku: { price: number; product: { id: number } };
  },
>(r: R) {
  return {
    ...r,
    slotId: r.campaign.id,
    slot: {
      id: r.campaign.id,
      label: null as string | null,
      startAt: r.campaign.startAt,
      endAt: r.campaign.endAt,
    },
    productId: r.sku.product.id,
    originalPrice: r.sku.price,
  };
}
