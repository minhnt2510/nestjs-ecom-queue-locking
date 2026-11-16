import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/services/prisma.service.js';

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
      createdById: shopId,
      deletedAt: null,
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
          audience: true,
          discountType: true,
          discountPercent: true,
          discountAmount: true,
          maxDiscount: true,
          minOrderValue: true,
          comboType: true,
          comboBuyQty: true,
          comboGetQty: true,
          comboPercent: true,
          comboPrice: true,
          endAt: true,
          campaignSlotId: true,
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
          .filter((p) => p.type === 'VOUCHER' && p.code && p.audience === 'ALL')
          .map((p) => ({
            id: p.id,
            name: p.name,
            code: p.code!,
            kind: p.discountType,
            percent: p.discountType === 'PERCENT' ? p.discountPercent : null,
            amount: p.discountType === 'AMOUNT' ? p.discountAmount : null,
            maxDiscount: p.maxDiscount,
            minOrderValue: p.minOrderValue,
            endAt: p.endAt,
          })),
        discounts: promotions
          .filter((p) => p.type === 'DISCOUNT')
          .map((p) => ({
            id: p.id,
            name: p.name,
            percent: p.discountPercent,
            endAt: p.endAt,
          })),
        flashSales: promotions
          .filter((p) => p.type === 'FLASH_SALE' && p._count.flashItems > 0)
          .map((p) => ({
            id: p.id,
            name: p.name,
            items: p._count.flashItems,
            endAt: p.endAt,
            fromCampaign: !!p.campaignSlotId,
          })),
        combos: promotions
          .filter((p) => p.type === 'COMBO')
          .map((p) => ({
            id: p.id,
            name: p.name,
            comboType: p.comboType,
            buyQty: p.comboBuyQty,
            getQty: p.comboGetQty,
            percent: p.comboPercent,
            price: p.comboPrice,
            endAt: p.endAt,
          })),
        campaigns: campaigns.map((c) => c.campaign),
      },
    };
  }
}
