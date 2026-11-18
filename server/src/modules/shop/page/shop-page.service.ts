import { comboOf } from '../../../domain/pricing/promotion-fields.js';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service.js';

/**
 * Trang shop (GĐ7.7): khối khuyến mãi đang chạy (voucher công khai, giảm giá, flash sale, combo,
 * chiến dịch sàn shop đang tham gia).
 */
@Injectable()
export class ShopPageService {
  constructor(private readonly prisma: PrismaService) {}

  async page(shopId: number) {
    const now = new Date();
    const active = {
      sellerId: shopId,
      isActive: true,
      AND: [
        { OR: [{ startAt: null }, { startAt: { lte: now } }] },
        { OR: [{ endAt: null }, { endAt: { gte: now } }] },
      ],
    };
    const [promotions, campaigns] = await Promise.all([
      this.prisma.promotion.findMany({
        where: active,
        select: {
          id: true,
          name: true,
          type: true,
          code: true,
          discountType: true,
          discountValue: true,
          maxDiscount: true,
          minOrderValue: true,
          combo: true,
          endAt: true,
          campaignId: true,
          _count: { select: { flashItems: true } },
        },
        orderBy: { endAt: 'asc' },
        take: 30,
      }),
      this.prisma.campaignRegistration.findMany({
        where: {
          sellerId: shopId,
          status: 'APPROVED',
          campaign: { status: { in: ['UPCOMING', 'RUNNING'] } },
        },
        select: {
          campaign: {
            select: {
              id: true,
              name: true,
              slug: true,
              startAt: true,
              endAt: true,
              status: true,
            },
          },
        },
        distinct: ['campaignId'],
      }),
    ]);

    return {
      shopId,
      promotions: {
        // Voucher công khai cho mọi người mua (voucher theo nhóm khách không hiện công khai)
        vouchers: promotions
          .filter((p) => p.type === 'VOUCHER' && p.code)
          .map((p) => ({
            id: p.id,
            name: p.name,
            code: p.code!,
            kind: p.discountType,
            percent: p.discountType === 'PERCENT' ? p.discountValue : null,
            amount: p.discountType === 'AMOUNT' ? p.discountValue : null,
            maxDiscount: p.maxDiscount,
            minOrderValue: p.minOrderValue,
            endAt: p.endAt,
          })),
        discounts: promotions
          .filter((p) => p.type === 'DISCOUNT')
          .map((p) => ({
            id: p.id,
            name: p.name,
            percent: p.discountValue,
            endAt: p.endAt,
          })),
        flashSales: promotions
          .filter((p) => p.type === 'FLASH_SALE' && p._count.flashItems > 0)
          .map((p) => ({
            id: p.id,
            name: p.name,
            items: p._count.flashItems,
            endAt: p.endAt,
            fromCampaign: !!p.campaignId,
          })),
        combos: promotions
          .filter((p) => p.type === 'COMBO')
          .map((p) => {
            const rule = comboOf(p.combo);
            return {
              id: p.id,
              name: p.name,
              comboType: rule?.type ?? null,
              buyQty: rule?.buyQty ?? null,
              getQty: rule?.getQty ?? null,
              percent: rule?.percent ?? null,
              price: rule?.price ?? null,
              endAt: p.endAt,
            };
          }),
        campaigns: campaigns.map((c) => c.campaign),
      },
    };
  }
}
