import { amountOf, comboOf, percentOf } from './promotion-fields.js';
import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import {
  computeQuote,
  type ComboInput,
  type FlashSaleInput,
  type PricingLineInput,
  type ProductDiscountInput,
  type Quote,
  type VoucherInput,
} from './pricing.core.js';

type Db = PrismaService | Prisma.TransactionClient;

/** Khuyến mãi đang hiệu lực: bật, chưa xóa, trong khung giờ (nếu có). */
const activeWhere = (now: Date): Prisma.PromotionWhereInput => ({
  isActive: true,
  AND: [
    { OR: [{ startAt: null }, { startAt: { lte: now } }] },
    { OR: [{ endAt: null }, { endAt: { gte: now } }] },
  ],
});

const HOLDING: Array<'RESERVED' | 'USED'> = ['RESERVED', 'USED'];

export interface VoucherOffer {
  promotionId: number;
  code: string;
  name: string;
  shopId: number;
  kind: 'PERCENT' | 'AMOUNT' | 'FREESHIP';
  percent: number | null;
  amount: number | null;
  maxDiscount: number | null;
  minOrderValue: number;
  endAt: string | null;
  eligible: boolean;
  reason: string | null;
}

/**
 * Tính giá dùng chung cho giỏ hàng, COD và VNPAY (GĐ2.1).
 * Phần tính toán nằm ở `pricing.core.ts` (hàm thuần, có unit test); service này nạp dữ liệu và giữ/trả lượt.
 */
@Injectable()
export class PricingService {
  /**
   * Báo giá. `codes` là mã người mua nhập (không phân biệt hoa thường).
   * Gọi trong transaction checkout (sau `lockCheckout`) để kiểm lượt mỗi người không bị đua.
   */
  async quote(
    db: Db,
    userId: number,
    lines: PricingLineInput[],
    codes: string[] = [],
    now = new Date(),
    /** GĐ3: phí ship theo shop từ ShippingService; bỏ trống = chưa có tỉnh nhận (phí 0). */
    shippingFeeByShop: Record<number, number> = {},
  ): Promise<Quote> {
    const shopIds = [...new Set(lines.map((l) => l.shopId))];
    const productIds = [...new Set(lines.map((l) => l.productId))];
    const skuIds = [...new Set(lines.map((l) => l.skuId))];
    const wanted = [
      ...new Set(codes.map((c) => c.trim().toUpperCase()).filter(Boolean)),
    ];

    const [productPromos, flashItems, combos, vouchers] = await Promise.all([
      db.promotion.findMany({
        where: {
          ...activeWhere(now),
          type: { in: ['DISCOUNT', 'FLASH_SALE'] },
          sellerId: { in: shopIds },
          discountValue: { gt: 0 },
          productIds: { hasSome: productIds },
        },
        select: {
          id: true,
          type: true,
          discountType: true,
          discountValue: true,
          productIds: true,
          _count: { select: { flashItems: true } },
        },
      }),
      db.flashSaleItem.findMany({
        where: {
          skuId: { in: skuIds },
          promotion: {
            ...activeWhere(now),
            type: 'FLASH_SALE',
            sellerId: { in: shopIds },
          },
        },
        select: {
          id: true,
          promotionId: true,
          skuId: true,
          salePrice: true,
          quota: true,
          sold: true,
          perUserLimit: true,
        },
      }),
      db.promotion.findMany({
        where: {
          ...activeWhere(now),
          type: 'COMBO',
          sellerId: { in: shopIds },
          combo: { not: Prisma.AnyNull },
        },
        select: {
          id: true,
          name: true,
          sellerId: true,
          combo: true,
          productIds: true,
        },
      }),
      wanted.length
        ? db.promotion.findMany({
            where: { code: { in: wanted }, type: 'VOUCHER' },
          })
        : Promise.resolve<Prisma.PromotionGetPayload<object>[]>([]),
    ]);

    // Flash sale có bảng suất theo SKU thì đi theo FlashSaleItem; bản cũ (chỉ có %) coi như giảm giá %.
    const productDiscounts: ProductDiscountInput[] = productPromos
      .filter((p) => p.type === 'DISCOUNT' || p._count.flashItems === 0)
      .map((p) => ({
        promotionId: p.id,
        percent: percentOf(p),
        productIds: p.productIds,
      }));

    const usedFlash = flashItems.length
      ? await db.promotionRedemption.groupBy({
          by: ['flashSaleItemId'],
          where: {
            userId,
            status: { in: HOLDING },
            flashSaleItemId: { in: flashItems.map((f) => f.id) },
          },
          _sum: { quantity: true },
        })
      : [];
    const usedByItem = new Map(
      usedFlash.map((u) => [u.flashSaleItemId, u._sum.quantity ?? 0]),
    );
    const flashSales: FlashSaleInput[] = flashItems.map((f) => ({
      promotionId: f.promotionId,
      flashSaleItemId: f.id,
      skuId: f.skuId,
      salePrice: f.salePrice,
      remaining: Math.max(0, f.quota - f.sold),
      userRemaining: Math.max(0, f.perUserLimit - (usedByItem.get(f.id) ?? 0)),
    }));

    const comboInputs: ComboInput[] = combos.flatMap((c) => {
      const rule = comboOf(c.combo);
      return rule
        ? [
            {
              promotionId: c.id,
              name: c.name,
              shopId: c.sellerId,
              kind: rule.type,
              productIds: c.productIds,
              buyQty: rule.buyQty,
              getQty: rule.getQty,
              percent: rule.percent,
              bundlePrice: rule.price,
            },
          ]
        : [];
    });

    const voucherInputs: VoucherInput[] = [];
    // Giữ thứ tự người mua nhập mã (lõi tính giá xét theo thứ tự này).
    const ordered = [...vouchers].sort(
      (a, b) => wanted.indexOf(a.code!) - wanted.indexOf(b.code!),
    );
    for (const v of ordered) {
      const check = await this.checkVoucher(db, v, userId, now);
      voucherInputs.push({
        promotionId: v.id,
        code: v.code!,
        shopId: v.sellerId,
        kind: v.discountType,
        percent: percentOf(v),
        amount: amountOf(v),
        maxDiscount: v.maxDiscount,
        minOrderValue: v.minOrderValue,
        productIds: v.productIds,
        eligible: check.ok,
        ineligibleReason: check.reason ?? undefined,
      });
    }
    const found = new Set(vouchers.map((v) => v.code));
    const unknownCodes = wanted.filter((c) => !found.has(c));

    return computeQuote({
      lines,
      productDiscounts,
      flashSales,
      combos: comboInputs,
      vouchers: voucherInputs,
      unknownCodes,
      shippingFeeByShop,
    });
  }

  /** Voucher đang mở của các shop trong giỏ, kèm việc người mua có dùng được không (để chọn ở giỏ hàng). */
  async offers(
    db: Db,
    userId: number,
    shopIds: number[],
    now = new Date(),
  ): Promise<VoucherOffer[]> {
    if (shopIds.length === 0) return [];
    const rows = await db.promotion.findMany({
      where: {
        ...activeWhere(now),
        type: 'VOUCHER',
        sellerId: { in: shopIds },
        code: { not: null },
      },
      orderBy: [{ sellerId: 'asc' }, { createdAt: 'desc' }],
      take: 100,
    });
    const out: VoucherOffer[] = [];
    for (const v of rows) {
      const check = await this.checkVoucher(db, v, userId, now);
      out.push({
        promotionId: v.id,
        code: v.code!,
        name: v.name,
        shopId: v.sellerId,
        kind: v.discountType,
        percent: v.discountType === 'PERCENT' ? v.discountValue : null,
        amount: amountOf(v),
        maxDiscount: v.maxDiscount,
        minOrderValue: v.minOrderValue,
        endAt: v.endAt ? v.endAt.toISOString() : null,
        eligible: check.ok,
        reason: check.reason,
      });
    }
    return out;
  }

  /** Kiểm thời gian, tổng lượt, lượt mỗi người. Không kiểm đơn tối thiểu (lõi tính giá kiểm). */
  private async checkVoucher(
    db: Db,
    v: {
      id: number;
      isActive: boolean;
      startAt: Date | null;
      endAt: Date | null;
      maxUses: number | null;
      usedCount: number;
      perUserLimit: number | null;
      sellerId: number;
    },
    userId: number,
    now: Date,
  ): Promise<{ ok: boolean; reason: string | null }> {
    if (!v.isActive) return { ok: false, reason: 'Mã đã tắt.' };
    if (v.startAt && v.startAt > now)
      return { ok: false, reason: 'Mã chưa đến thời gian sử dụng.' };
    if (v.endAt && v.endAt < now)
      return { ok: false, reason: 'Mã đã hết hạn.' };
    if (v.maxUses != null && v.usedCount >= v.maxUses)
      return { ok: false, reason: 'Mã đã hết lượt sử dụng.' };
    if (v.perUserLimit != null) {
      const mine = await db.promotionRedemption.count({
        where: { promotionId: v.id, userId, status: { in: HOLDING } },
      });
      if (mine >= v.perUserLimit)
        return {
          ok: false,
          reason: `Bạn đã dùng hết ${v.perUserLimit} lượt của mã này.`,
        };
    }
    return { ok: true, reason: null };
  }

  /** Checkout chỉ chấp nhận khi mọi mã nhập vào đều dùng được (giỏ hàng thì chỉ hiện lỗi). */
  assertNoVoucherErrors(quote: Quote) {
    if (quote.voucherErrors.length) {
      const e = quote.voucherErrors[0];
      throw new BadRequestException(`Mã ${e.code}: ${e.reason}`);
    }
  }

  /** Client gửi tổng tiền đã thấy; khác tổng tính lại thì không tạo đơn âm thầm. */
  assertExpectedTotal(quote: Quote, expectedTotal?: number) {
    if (
      expectedTotal != null &&
      Math.round(expectedTotal) !== quote.totals.total
    ) {
      throw new ConflictException(
        `Giá đã thay đổi (${expectedTotal.toLocaleString('vi-VN')}đ → ${quote.totals.total.toLocaleString('vi-VN')}đ). Vui lòng xem lại giỏ hàng.`,
      );
    }
  }

  /**
   * Giữ suất flash sale và lượt voucher có điều kiện, ghi PromotionRedemption (GĐ2.4, GĐ2.7).
   * COD: `orderIdByShop` + USED. VNPAY: `paymentIntentId` + RESERVED (xác nhận ở `confirmIntent`).
   * Hết suất/hết lượt giữa lúc báo giá và lúc giữ → 409, cả transaction rollback.
   */
  async reserve(
    tx: Prisma.TransactionClient,
    quote: Quote,
    userId: number,
    target:
      { orderIdByShop: Map<number, number> } | { paymentIntentId: number },
  ) {
    const status = 'paymentIntentId' in target ? 'RESERVED' : 'USED';
    const refs = (shopId: number) =>
      'paymentIntentId' in target
        ? { paymentIntentId: target.paymentIntentId, orderId: null }
        : {
            orderId: target.orderIdByShop.get(shopId) ?? null,
            paymentIntentId: null,
          };
    const rows: Prisma.PromotionRedemptionCreateManyInput[] = [];

    for (const line of quote.lines) {
      if (
        line.priceSource !== 'FLASH_SALE' ||
        !line.flashSaleItemId ||
        !line.flashPromotionId
      )
        continue;
      const updated = await tx.$executeRaw`
        UPDATE "FlashSaleItem" SET "sold" = "sold" + ${line.quantity}
        WHERE "id" = ${line.flashSaleItemId} AND "sold" + ${line.quantity} <= "quota"`;
      if (updated !== 1) {
        throw new ConflictException(
          'Suất flash sale vừa hết, giá đã thay đổi. Vui lòng xem lại giỏ hàng.',
        );
      }
      rows.push({
        promotionId: line.flashPromotionId,
        userId,
        flashSaleItemId: line.flashSaleItemId,
        quantity: line.quantity,
        status,
        ...refs(line.shopId),
      });
    }

    for (const shop of quote.shops) {
      for (const applied of [shop.voucher, shop.freeship]) {
        if (!applied) continue;
        const updated = await tx.$executeRaw`
          UPDATE "Promotion" SET "usedCount" = "usedCount" + 1
          WHERE "id" = ${applied.promotionId} AND ("maxUses" IS NULL OR "usedCount" < "maxUses")`;
        if (updated !== 1)
          throw new ConflictException(
            `Mã ${applied.code ?? ''} vừa hết lượt sử dụng. Vui lòng xem lại giỏ hàng.`,
          );
        rows.push({
          promotionId: applied.promotionId,
          userId,
          quantity: 1,
          status,
          ...refs(shop.shopId),
        });
      }
      // Combo không giới hạn lượt; ghi để đo hiệu quả (GĐ7.8).
      for (const c of shop.combos) {
        rows.push({
          promotionId: c.promotionId,
          userId,
          quantity: 1,
          status,
          ...refs(shop.shopId),
        });
      }
    }
    if (rows.length) await tx.promotionRedemption.createMany({ data: rows });
  }

  /** VNPAY đã thanh toán: gắn lượt đang giữ vào đơn theo shop. */
  async confirmIntent(
    tx: Prisma.TransactionClient,
    paymentIntentId: number,
    orderIdByShop: Map<number, number>,
  ) {
    for (const [shopId, orderId] of orderIdByShop) {
      await tx.promotionRedemption.updateMany({
        // Lượt dùng thuộc shop nào xác định qua khuyến mãi của shop đó.
        where: {
          paymentIntentId,
          status: 'RESERVED',
          promotion: { sellerId: shopId },
        },
        data: { status: 'USED', orderId },
      });
    }
  }

  /** Hủy đơn / VNPAY hết hạn: trả suất và lượt đúng một lần (claim từng dòng theo trạng thái). */
  async release(
    tx: Prisma.TransactionClient,
    where: { orderId: number } | { paymentIntentId: number },
  ) {
    const rows = await tx.promotionRedemption.findMany({
      where: { ...where, status: { in: HOLDING } },
    });
    for (const r of rows) {
      const claimed = await tx.promotionRedemption.updateMany({
        where: { id: r.id, status: { in: HOLDING } },
        data: { status: 'RELEASED' },
      });
      if (claimed.count !== 1) continue;
      if (r.flashSaleItemId) {
        await tx.$executeRaw`
          UPDATE "FlashSaleItem" SET "sold" = GREATEST("sold" - ${r.quantity}, 0) WHERE "id" = ${r.flashSaleItemId}`;
      } else {
        await tx.$executeRaw`
          UPDATE "Promotion" SET "usedCount" = GREATEST("usedCount" - 1, 0)
          WHERE "id" = ${r.promotionId} AND "type" = 'VOUCHER'`;
      }
    }
  }
}
