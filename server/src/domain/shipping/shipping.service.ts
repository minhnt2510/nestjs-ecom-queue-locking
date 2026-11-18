import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import { ADMIN_AREAS } from './areas.js';
import { QUOTE_BY_PROVIDER } from './shipping-provider.js';
import { totalWeight, zoneOf, type Zone } from './shipping.tariff.js';

type Db = PrismaService | Prisma.TransactionClient;

export interface ShopShippingQuote {
  shopId: number;
  fromProvinceCode: string | null;
  toProvinceCode: string;
  zone: Zone;
  weightGram: number;
  fee: number;
}

/** Phí vận chuyển theo shop (GĐ3.5). Dùng chung cho báo giá giỏ, COD và VNPAY. */
@Injectable()
export class ShippingService {
  /** 34 tỉnh/thành (hằng số trong code). */
  areas() {
    return ADMIN_AREAS;
  }

  assertProvince(code: string | null | undefined): string {
    if (!code)
      throw new BadRequestException('Vui lòng chọn tỉnh/thành nhận hàng.');
    const area = this.areas().find((a) => a.code === code);
    if (!area)
      throw new BadRequestException('Tỉnh/thành nhận hàng không hợp lệ.');
    return area.code;
  }

  /**
   * Báo giá phí ship cho từng shop trong giỏ. Không có tỉnh nhận → phí 0 và `missingProvince` (giỏ hàng
   * vẫn hiển thị, checkout bắt buộc chọn tỉnh).
   */
  async quoteForLines(
    db: Db,
    lines: Array<{ shopId: number; skuId: number; quantity: number }>,
    toProvinceCode: string | null | undefined,
  ): Promise<{
    feeByShop: Record<number, number>;
    shops: ShopShippingQuote[];
    missingProvince: boolean;
  }> {
    const areas = this.areas();
    const to = toProvinceCode
      ? areas.find((a) => a.code === toProvinceCode)
      : undefined;
    if (!to) return { feeByShop: {}, shops: [], missingProvince: true };

    const shopIds = [...new Set(lines.map((l) => l.shopId))];
    const settings = await db.shop.findMany({
      where: { sellerId: { in: shopIds } },
      select: { sellerId: true, pickupProvinceCode: true },
    });
    const pickupByShop = new Map(
      settings.map((s) => [s.sellerId, s.pickupProvinceCode]),
    );

    const shops: ShopShippingQuote[] = shopIds.map((shopId) => {
      const fromCode = pickupByShop.get(shopId) ?? null;
      const from = fromCode
        ? areas.find((a) => a.code === fromCode)
        : undefined;
      const weightGram = totalWeight(
        lines
          .filter((l) => l.shopId === shopId)
          // Không lưu cân nặng SKU: mỗi món tính theo cân nặng mặc định của biểu phí.
          .map((l) => ({ weightGram: null, quantity: l.quantity })),
      );
      const zone = zoneOf(from ?? null, to);
      return {
        shopId,
        fromProvinceCode: from?.code ?? null,
        toProvinceCode: to.code,
        zone,
        weightGram,
        fee: QUOTE_BY_PROVIDER.SIM(zone, weightGram),
      };
    });
    return {
      feeByShop: Object.fromEntries(shops.map((s) => [s.shopId, s.fee])),
      shops,
      missingProvince: false,
    };
  }
}
