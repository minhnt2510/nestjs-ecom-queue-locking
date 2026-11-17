/**
 * Lõi tính giá GĐ2 — hàm thuần, không đọc database, để unit test được.
 *
 * Thứ tự đã chốt 13/10 (KE_HOACH_PHAT_TRIEN_SELLER.md mục 11 câu 3):
 *   1. Giảm giá sản phẩm: flash sale theo SKU hoặc giảm giá % — lấy mức tốt hơn, không cộng.
 *      Flash sale chỉ áp khi đủ suất cho CẢ dòng (suất còn lại của sàn và của người mua);
 *      không đủ thì cả dòng tính giá khác và trả `flashNotice` để giỏ hàng báo "chỉ còn N suất".
 *   2. Combo — không gồm dòng đang flash sale. Một dòng chỉ thuộc một combo (chọn combo giảm nhiều nhất trước).
 *   3. Voucher shop (PERCENT / AMOUNT) — tính trên tiền hàng của shop sau bước 1–2 (hoặc phần sản phẩm
 *      trong phạm vi voucher); đơn tối thiểu kiểm trên cùng con số; tiền giảm chia về dòng theo tỉ lệ.
 *   4. Voucher freeship — tối đa bằng phí ship (và trần nếu có).
 * Mỗi shop: tối đa 1 voucher giảm giá + 1 voucher freeship. Mọi số tiền là số nguyên VND.
 */

export type PriceSource = 'NONE' | 'DISCOUNT' | 'FLASH_SALE';
export type VoucherKind = 'PERCENT' | 'AMOUNT' | 'FREESHIP';
export type ComboKind = 'BUY_X_GET_Y' | 'MULTI_BUY' | 'BUNDLE_PRICE';

export interface PricingLineInput {
  /** Khóa của dòng (cartItemId). */
  key: number;
  skuId: number;
  productId: number;
  shopId: number;
  /** Giá gốc SKU. */
  basePrice: number;
  quantity: number;
}

export interface ProductDiscountInput {
  promotionId: number;
  percent: number;
  productIds: number[];
}

export interface FlashSaleInput {
  promotionId: number;
  flashSaleItemId: number;
  skuId: number;
  salePrice: number;
  /** quota - sold */
  remaining: number;
  /** perUserLimit - số suất người mua đã dùng/đang giữ */
  userRemaining: number;
}

export interface ComboInput {
  promotionId: number;
  name: string;
  shopId: number;
  kind: ComboKind;
  productIds: number[];
  buyQty: number;
  getQty?: number | null;
  percent?: number | null;
  bundlePrice?: number | null;
}

export interface VoucherInput {
  promotionId: number;
  code: string;
  shopId: number;
  kind: VoucherKind;
  percent?: number | null;
  amount?: number | null;
  maxDiscount?: number | null;
  minOrderValue: number;
  /** Rỗng = áp cho mọi sản phẩm của shop. */
  productIds: number[];
  /** Kết quả kiểm thời gian, lượt, đối tượng do phần nạp dữ liệu làm. */
  eligible: boolean;
  ineligibleReason?: string;
}

export interface PricingInput {
  lines: PricingLineInput[];
  productDiscounts: ProductDiscountInput[];
  flashSales: FlashSaleInput[];
  combos: ComboInput[];
  /** Voucher người mua đã chọn (đã tra theo mã). */
  vouchers: VoucherInput[];
  /** Mã người mua nhập mà không tìm thấy. */
  unknownCodes?: string[];
  shippingFeeByShop?: Record<number, number>;
}

export interface PricedLine {
  key: number;
  skuId: number;
  productId: number;
  shopId: number;
  quantity: number;
  basePrice: number;
  /** Đơn giá sau bước 1. */
  unitPrice: number;
  priceSource: PriceSource;
  productPromotionId: number | null;
  flashSaleItemId: number | null;
  flashPromotionId: number | null;
  /** Có flash sale nhưng không đủ suất cho cả dòng. */
  flashNotice: { available: number; salePrice: number } | null;
  productDiscount: number;
  comboPromotionId: number | null;
  comboDiscount: number;
  voucherDiscount: number;
  /** Thành tiền cuối của dòng. */
  lineTotal: number;
  /** = lineTotal / quantity, có thể lẻ. */
  finalUnitPrice: number;
}

export interface AppliedPromotion {
  promotionId: number;
  code?: string;
  name?: string;
  discount: number;
}

export interface PricedShop {
  shopId: number;
  itemsSubtotal: number;
  productDiscount: number;
  comboDiscount: number;
  voucherDiscount: number;
  shippingFee: number;
  shippingDiscount: number;
  total: number;
  voucher: AppliedPromotion | null;
  freeship: AppliedPromotion | null;
  combos: AppliedPromotion[];
}

export interface VoucherError {
  code: string;
  reason: string;
}

export interface Quote {
  lines: PricedLine[];
  shops: PricedShop[];
  totals: {
    itemsSubtotal: number;
    productDiscount: number;
    comboDiscount: number;
    voucherDiscount: number;
    shippingFee: number;
    shippingDiscount: number;
    total: number;
  };
  voucherErrors: VoucherError[];
}

const money = (n: number) => Math.round(n);
const formatVnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`;

/**
 * Chia `amount` cho các phần theo tỉ lệ `weights`, tổng đúng bằng `amount`
 * (phương pháp phần dư lớn nhất), không phần nào vượt trọng số của nó.
 */
export function allocate(amount: number, weights: number[]): number[] {
  const total = weights.reduce((a, b) => a + b, 0);
  if (amount <= 0 || total <= 0) return weights.map(() => 0);
  const capped = Math.min(amount, total);
  const raw = weights.map((w) => (capped * w) / total);
  const base = raw.map((r) => Math.floor(r));
  let rest = capped - base.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (rest <= 0) break;
    if (base[i] < weights[i]) {
      base[i] += 1;
      rest -= 1;
    }
  }
  return base;
}

/** Tiền giảm của một combo trên tập đơn giá (mỗi phần tử là một món). */
export function comboDiscountFor(
  combo: ComboInput,
  unitPrices: number[],
): number {
  const n = unitPrices.length;
  if (n === 0) return 0;
  switch (combo.kind) {
    case 'BUY_X_GET_Y': {
      const x = combo.buyQty;
      const y = combo.getQty ?? 0;
      if (x <= 0 || y <= 0) return 0;
      const groups = Math.floor(n / (x + y));
      const freeCount = groups * y;
      const asc = [...unitPrices].sort((a, b) => a - b);
      return asc.slice(0, freeCount).reduce((a, b) => a + b, 0);
    }
    case 'MULTI_BUY': {
      const pct = combo.percent ?? 0;
      if (n < combo.buyQty || pct <= 0) return 0;
      const sum = unitPrices.reduce((a, b) => a + b, 0);
      return money((sum * pct) / 100);
    }
    case 'BUNDLE_PRICE': {
      const size = combo.buyQty;
      const price = combo.bundlePrice ?? 0;
      if (size <= 1 || price <= 0) return 0;
      // Gom món đắt trước để người mua được lợi nhất.
      const desc = [...unitPrices].sort((a, b) => b - a);
      const groups = Math.floor(n / size);
      let discount = 0;
      for (let g = 0; g < groups; g++) {
        const sum = desc
          .slice(g * size, (g + 1) * size)
          .reduce((a, b) => a + b, 0);
        discount += Math.max(0, sum - price);
      }
      return discount;
    }
    default:
      return 0;
  }
}

/** Tính báo giá cho giỏ hàng. */
export function computeQuote(input: PricingInput): Quote {
  const voucherErrors: VoucherError[] = (input.unknownCodes ?? []).map(
    (code) => ({
      code,
      reason: 'Mã giảm giá không tồn tại.',
    }),
  );

  // ---- Bước 1: giảm giá sản phẩm / flash sale
  const bestPercent = new Map<
    number,
    { promotionId: number; percent: number }
  >();
  for (const d of input.productDiscounts) {
    if (d.percent <= 0) continue;
    for (const pid of d.productIds) {
      const cur = bestPercent.get(pid);
      if (!cur || d.percent > cur.percent)
        bestPercent.set(pid, {
          promotionId: d.promotionId,
          percent: d.percent,
        });
    }
  }
  // Flash sale tốt nhất theo SKU (giá thấp nhất); suất dùng dần nếu SKU xuất hiện ở nhiều dòng.
  const flashBySku = new Map<number, FlashSaleInput & { usedHere: number }>();
  for (const f of input.flashSales) {
    const cur = flashBySku.get(f.skuId);
    if (!cur || f.salePrice < cur.salePrice)
      flashBySku.set(f.skuId, { ...f, usedHere: 0 });
  }

  const lines: PricedLine[] = input.lines.map((l) => {
    const base = money(l.basePrice);
    const pct = bestPercent.get(l.productId);
    const discountUnit = pct ? money((base * (100 - pct.percent)) / 100) : base;
    let unit = base;
    let source: PriceSource = 'NONE';
    let productPromotionId: number | null = null;
    let flashSaleItemId: number | null = null;
    let flashPromotionId: number | null = null;
    let flashNotice: PricedLine['flashNotice'] = null;
    if (pct && discountUnit < base) {
      unit = discountUnit;
      source = 'DISCOUNT';
      productPromotionId = pct.promotionId;
    }
    const flash = flashBySku.get(l.skuId);
    if (flash && flash.salePrice < base) {
      const available = Math.max(
        0,
        Math.min(flash.remaining, flash.userRemaining) - flash.usedHere,
      );
      if (l.quantity <= available) {
        if (flash.salePrice < unit) {
          unit = flash.salePrice;
          source = 'FLASH_SALE';
          productPromotionId = flash.promotionId;
          flashSaleItemId = flash.flashSaleItemId;
          flashPromotionId = flash.promotionId;
          flash.usedHere += l.quantity;
        }
      } else if (flash.salePrice < unit) {
        flashNotice = { available, salePrice: flash.salePrice };
      }
    }
    const after = unit * l.quantity;
    return {
      key: l.key,
      skuId: l.skuId,
      productId: l.productId,
      shopId: l.shopId,
      quantity: l.quantity,
      basePrice: base,
      unitPrice: unit,
      priceSource: source,
      productPromotionId,
      flashSaleItemId,
      flashPromotionId,
      flashNotice,
      productDiscount: (base - unit) * l.quantity,
      comboPromotionId: null,
      comboDiscount: 0,
      voucherDiscount: 0,
      lineTotal: after,
      finalUnitPrice: unit,
    };
  });

  const shopIds = [...new Set(lines.map((l) => l.shopId))];
  const shops: PricedShop[] = [];

  // ---- Gom voucher theo shop, giữ thứ tự người mua nhập. Mã đầu tiên áp được sẽ dùng;
  // mã đứng trước mà không áp được (đơn tối thiểu, phạm vi) không chiếm chỗ của mã sau.
  const discountCandidates = new Map<number, VoucherInput[]>();
  const freeshipCandidates = new Map<number, VoucherInput[]>();
  for (const v of input.vouchers) {
    if (!shopIds.includes(v.shopId)) {
      voucherErrors.push({
        code: v.code,
        reason: 'Mã không áp dụng cho sản phẩm nào trong đơn.',
      });
      continue;
    }
    if (!v.eligible) {
      voucherErrors.push({
        code: v.code,
        reason: v.ineligibleReason ?? 'Mã không dùng được.',
      });
      continue;
    }
    const bucket =
      v.kind === 'FREESHIP' ? freeshipCandidates : discountCandidates;
    bucket.set(v.shopId, [...(bucket.get(v.shopId) ?? []), v]);
  }
  const oneOnly = (v: VoucherInput) =>
    voucherErrors.push({
      code: v.code,
      reason:
        v.kind === 'FREESHIP'
          ? 'Mỗi shop chỉ dùng 1 voucher freeship cho một đơn.'
          : 'Mỗi shop chỉ dùng 1 voucher giảm giá cho một đơn.',
    });

  for (const shopId of shopIds) {
    const shopLines = lines.filter((l) => l.shopId === shopId);

    // ---- Bước 2: combo (bỏ dòng flash sale); chọn combo giảm nhiều nhất trước, mỗi dòng một combo
    const appliedCombos: AppliedPromotion[] = [];
    const combos = input.combos.filter((c) => c.shopId === shopId);
    const usedKeys = new Set<number>();
    for (;;) {
      let best: {
        combo: ComboInput;
        discount: number;
        members: PricedLine[];
      } | null = null;
      for (const combo of combos) {
        if (appliedCombos.some((a) => a.promotionId === combo.promotionId))
          continue;
        const members = shopLines.filter(
          (l) =>
            !usedKeys.has(l.key) &&
            l.priceSource !== 'FLASH_SALE' &&
            combo.productIds.includes(l.productId),
        );
        const units = members.flatMap((l) =>
          Array<number>(l.quantity).fill(l.unitPrice),
        );
        const discount = comboDiscountFor(combo, units);
        if (discount > 0 && (!best || discount > best.discount))
          best = { combo, discount, members };
      }
      if (!best) break;
      const shares = allocate(
        best.discount,
        best.members.map((l) => l.lineTotal),
      );
      best.members.forEach((l, i) => {
        l.comboDiscount = shares[i];
        l.comboPromotionId = best.combo.promotionId;
        l.lineTotal -= shares[i];
        usedKeys.add(l.key);
      });
      appliedCombos.push({
        promotionId: best.combo.promotionId,
        name: best.combo.name,
        discount: best.discount,
      });
    }

    const afterCombo = shopLines.reduce((a, l) => a + l.lineTotal, 0);

    // ---- Bước 3: voucher giảm giá
    let voucherApplied: AppliedPromotion | null = null;
    for (const voucher of discountCandidates.get(shopId) ?? []) {
      if (voucherApplied) {
        oneOnly(voucher);
        continue;
      }
      const scope = voucher.productIds.length
        ? shopLines.filter((l) => voucher.productIds.includes(l.productId))
        : shopLines;
      const scopeTotal = scope.reduce((a, l) => a + l.lineTotal, 0);
      if (scope.length === 0) {
        voucherErrors.push({
          code: voucher.code,
          reason: 'Mã không áp dụng cho sản phẩm nào trong đơn.',
        });
      } else if (scopeTotal < voucher.minOrderValue) {
        voucherErrors.push({
          code: voucher.code,
          reason: `Đơn tối thiểu ${formatVnd(voucher.minOrderValue)} (hiện ${formatVnd(scopeTotal)}).`,
        });
      } else {
        let discount =
          voucher.kind === 'AMOUNT'
            ? money(voucher.amount ?? 0)
            : money((scopeTotal * (voucher.percent ?? 0)) / 100);
        if (voucher.maxDiscount != null)
          discount = Math.min(discount, voucher.maxDiscount);
        discount = Math.max(0, Math.min(discount, scopeTotal));
        if (discount > 0) {
          const shares = allocate(
            discount,
            scope.map((l) => l.lineTotal),
          );
          scope.forEach((l, i) => {
            l.voucherDiscount = shares[i];
            l.lineTotal -= shares[i];
          });
          voucherApplied = {
            promotionId: voucher.promotionId,
            code: voucher.code,
            discount,
          };
        } else {
          voucherErrors.push({
            code: voucher.code,
            reason: 'Mã không giảm được cho đơn này.',
          });
        }
      }
    }

    // ---- Bước 4: voucher freeship
    const shippingFee = money(input.shippingFeeByShop?.[shopId] ?? 0);
    let shippingDiscount = 0;
    let freeshipApplied: AppliedPromotion | null = null;
    for (const freeship of freeshipCandidates.get(shopId) ?? []) {
      if (freeshipApplied) {
        oneOnly(freeship);
        continue;
      }
      if (afterCombo < freeship.minOrderValue) {
        voucherErrors.push({
          code: freeship.code,
          reason: `Đơn tối thiểu ${formatVnd(freeship.minOrderValue)} (hiện ${formatVnd(afterCombo)}).`,
        });
      } else {
        shippingDiscount =
          freeship.maxDiscount != null
            ? Math.min(shippingFee, freeship.maxDiscount)
            : shippingFee;
        // Phí ship = 0 (chưa có GĐ3) vẫn ghi nhận mã để người mua thấy mã hợp lệ.
        freeshipApplied = {
          promotionId: freeship.promotionId,
          code: freeship.code,
          discount: shippingDiscount,
        };
      }
    }

    for (const l of shopLines) l.finalUnitPrice = l.lineTotal / l.quantity;

    const itemsSubtotal = shopLines.reduce(
      (a, l) => a + l.basePrice * l.quantity,
      0,
    );
    const productDiscount = shopLines.reduce(
      (a, l) => a + l.productDiscount,
      0,
    );
    const comboDiscount = shopLines.reduce((a, l) => a + l.comboDiscount, 0);
    const voucherDiscount = shopLines.reduce(
      (a, l) => a + l.voucherDiscount,
      0,
    );
    const merchandise = shopLines.reduce((a, l) => a + l.lineTotal, 0);
    shops.push({
      shopId,
      itemsSubtotal,
      productDiscount,
      comboDiscount,
      voucherDiscount,
      shippingFee,
      shippingDiscount,
      total: merchandise + shippingFee - shippingDiscount,
      voucher: voucherApplied,
      freeship: freeshipApplied,
      combos: appliedCombos,
    });
  }

  const sum = (k: keyof PricedShop) =>
    shops.reduce((a, s) => a + (s[k] as number), 0);
  return {
    lines,
    shops,
    totals: {
      itemsSubtotal: sum('itemsSubtotal'),
      productDiscount: sum('productDiscount'),
      comboDiscount: sum('comboDiscount'),
      voucherDiscount: sum('voucherDiscount'),
      shippingFee: sum('shippingFee'),
      shippingDiscount: sum('shippingDiscount'),
      total: sum('total'),
    },
    voucherErrors,
  };
}
