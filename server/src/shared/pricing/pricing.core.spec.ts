import {
  allocate,
  comboDiscountFor,
  computeQuote,
  type ComboInput,
  type PricingInput,
  type VoucherInput,
} from './pricing.core.js';

const SHOP_A = 3;
const SHOP_B = 9;

function input(partial: Partial<PricingInput>): PricingInput {
  return {
    lines: [],
    productDiscounts: [],
    flashSales: [],
    combos: [],
    vouchers: [],
    ...partial,
  };
}

function voucher(
  v: Partial<VoucherInput> & Pick<VoucherInput, 'code' | 'kind'>,
): VoucherInput {
  return {
    promotionId: 100,
    shopId: SHOP_A,
    minOrderValue: 0,
    productIds: [],
    eligible: true,
    ...v,
  };
}

const combo = (
  c: Partial<ComboInput> & Pick<ComboInput, 'kind' | 'buyQty'>,
): ComboInput => ({
  promotionId: 200,
  name: 'Combo',
  shopId: SHOP_A,
  productIds: [1, 2, 3, 4],
  ...c,
});

describe('allocate', () => {
  it('chia đúng tổng, theo tỉ lệ, phần dư cho phần lẻ lớn nhất', () => {
    expect(allocate(100, [100, 100, 100])).toEqual([34, 33, 33]);
    expect(allocate(50_000, [900_000, 0])).toEqual([50_000, 0]);
    const parts = allocate(85_501, [300_001, 555_000, 1]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(85_501);
  });
  it('không chia quá trọng số', () => {
    expect(allocate(500, [100, 200])).toEqual([100, 200]);
  });
});

describe('comboDiscountFor', () => {
  it('mua 2 tặng 1: món rẻ nhất được tặng theo từng nhóm 3', () => {
    const c = combo({ kind: 'BUY_X_GET_Y', buyQty: 2, getQty: 1 });
    expect(comboDiscountFor(c, [300, 100, 200])).toBe(100);
    expect(comboDiscountFor(c, [300, 100, 200, 50, 400, 250])).toBe(150); // 2 nhóm: tặng 50 + 100
    expect(comboDiscountFor(c, [300, 100])).toBe(0);
  });
  it('mua nhiều giảm %: chỉ khi đủ số món', () => {
    const c = combo({ kind: 'MULTI_BUY', buyQty: 2, percent: 5 });
    expect(comboDiscountFor(c, [450_000])).toBe(0);
    expect(comboDiscountFor(c, [450_000, 450_000])).toBe(45_000);
  });
  it('gói giá cố định: gom món đắt trước, phần lẻ không vào gói', () => {
    const c = combo({ kind: 'BUNDLE_PRICE', buyQty: 3, bundlePrice: 500 });
    expect(comboDiscountFor(c, [300, 250, 200, 100])).toBe(250);
    expect(comboDiscountFor(c, [100, 100, 100])).toBe(0); // gói đắt hơn tổng → không giảm
  });
});

describe('computeQuote — ví dụ đã chốt với người dùng', () => {
  it('500.000đ giảm 10%, mua 2, combo 2 món -5%, voucher 10% trần 50.000, ship 30.000 freeship 20.000 → 815.000đ', () => {
    const q = computeQuote(
      input({
        lines: [
          {
            key: 1,
            skuId: 11,
            productId: 1,
            shopId: SHOP_A,
            basePrice: 500_000,
            quantity: 2,
          },
        ],
        productDiscounts: [{ promotionId: 1, percent: 10, productIds: [1] }],
        combos: [combo({ kind: 'MULTI_BUY', buyQty: 2, percent: 5 })],
        vouchers: [
          voucher({
            code: 'GIAM10',
            kind: 'PERCENT',
            percent: 10,
            maxDiscount: 50_000,
            minOrderValue: 500_000,
          }),
          voucher({
            promotionId: 101,
            code: 'SHIP20',
            kind: 'FREESHIP',
            maxDiscount: 20_000,
          }),
        ],
        shippingFeeByShop: { [SHOP_A]: 30_000 },
      }),
    );
    const shop = q.shops[0];
    expect(shop.itemsSubtotal).toBe(1_000_000);
    expect(shop.productDiscount).toBe(100_000);
    expect(shop.comboDiscount).toBe(45_000);
    expect(shop.voucherDiscount).toBe(50_000); // 10% của 855.000 = 85.500, chặn ở trần
    expect(shop.shippingFee).toBe(30_000);
    expect(shop.shippingDiscount).toBe(20_000);
    expect(shop.total).toBe(815_000);
    expect(q.totals.total).toBe(815_000);
    expect(q.lines[0].lineTotal).toBe(805_000);
    expect(q.lines[0].finalUnitPrice).toBe(402_500);
    expect(q.voucherErrors).toEqual([]);
  });
});

describe('bước 1 — flash sale và giảm giá', () => {
  const line = {
    key: 1,
    skuId: 11,
    productId: 1,
    shopId: SHOP_A,
    basePrice: 500_000,
    quantity: 2,
  };
  const flash = {
    promotionId: 5,
    flashSaleItemId: 50,
    skuId: 11,
    salePrice: 400_000,
    remaining: 10,
    userRemaining: 3,
  };

  it('lấy mức tốt hơn: flash 400k thắng giảm 10% (450k)', () => {
    const q = computeQuote(
      input({
        lines: [line],
        flashSales: [flash],
        productDiscounts: [{ promotionId: 1, percent: 10, productIds: [1] }],
      }),
    );
    expect(q.lines[0].priceSource).toBe('FLASH_SALE');
    expect(q.lines[0].unitPrice).toBe(400_000);
    expect(q.lines[0].flashSaleItemId).toBe(50);
  });

  it('lấy mức tốt hơn: giảm 50% (250k) thắng flash 400k, không tiêu suất flash', () => {
    const q = computeQuote(
      input({
        lines: [line],
        flashSales: [flash],
        productDiscounts: [{ promotionId: 1, percent: 50, productIds: [1] }],
      }),
    );
    expect(q.lines[0].priceSource).toBe('DISCOUNT');
    expect(q.lines[0].unitPrice).toBe(250_000);
    expect(q.lines[0].flashSaleItemId).toBeNull();
    expect(q.lines[0].flashNotice).toBeNull();
  });

  it('hai giảm giá % trên cùng sản phẩm: không cộng, lấy mức cao hơn', () => {
    const q = computeQuote(
      input({
        lines: [line],
        productDiscounts: [
          { promotionId: 1, percent: 10, productIds: [1] },
          { promotionId: 2, percent: 20, productIds: [1] },
        ],
      }),
    );
    expect(q.lines[0].unitPrice).toBe(400_000);
    expect(q.lines[0].productPromotionId).toBe(2);
  });

  it('không đủ suất của sàn cho cả dòng → cả dòng giá thường, báo còn N suất', () => {
    const q = computeQuote(
      input({
        lines: [{ ...line, quantity: 3 }],
        flashSales: [{ ...flash, remaining: 2 }],
      }),
    );
    expect(q.lines[0].priceSource).toBe('NONE');
    expect(q.lines[0].unitPrice).toBe(500_000);
    expect(q.lines[0].flashNotice).toEqual({
      available: 2,
      salePrice: 400_000,
    });
  });

  it('vượt giới hạn mỗi người → cả dòng giá thường', () => {
    const q = computeQuote(
      input({
        lines: [{ ...line, quantity: 2 }],
        flashSales: [{ ...flash, userRemaining: 1 }],
      }),
    );
    expect(q.lines[0].priceSource).toBe('NONE');
    expect(q.lines[0].flashNotice).toEqual({
      available: 1,
      salePrice: 400_000,
    });
  });

  it('hết suất → giá thường, vẫn mua được', () => {
    const q = computeQuote(
      input({ lines: [line], flashSales: [{ ...flash, remaining: 0 }] }),
    );
    expect(q.lines[0].unitPrice).toBe(500_000);
    expect(q.lines[0].flashNotice).toEqual({
      available: 0,
      salePrice: 400_000,
    });
  });

  it('làm tròn tới 1đ', () => {
    const q = computeQuote(
      input({
        lines: [{ ...line, basePrice: 199_999.5, quantity: 1 }],
        productDiscounts: [{ promotionId: 1, percent: 33, productIds: [1] }],
      }),
    );
    expect(q.lines[0].basePrice).toBe(200_000);
    expect(q.lines[0].unitPrice).toBe(134_000);
    expect(Number.isInteger(q.totals.total)).toBe(true);
  });
});

describe('bước 2 — combo', () => {
  it('dòng đang flash sale không được tính vào combo', () => {
    const q = computeQuote(
      input({
        lines: [
          {
            key: 1,
            skuId: 11,
            productId: 1,
            shopId: SHOP_A,
            basePrice: 300_000,
            quantity: 1,
          },
          {
            key: 2,
            skuId: 21,
            productId: 2,
            shopId: SHOP_A,
            basePrice: 200_000,
            quantity: 1,
          },
        ],
        flashSales: [
          {
            promotionId: 5,
            flashSaleItemId: 50,
            skuId: 11,
            salePrice: 250_000,
            remaining: 5,
            userRemaining: 3,
          },
        ],
        combos: [combo({ kind: 'MULTI_BUY', buyQty: 2, percent: 10 })],
      }),
    );
    expect(q.lines[0].priceSource).toBe('FLASH_SALE');
    expect(q.shops[0].comboDiscount).toBe(0); // chỉ còn 1 món đủ điều kiện
  });

  it('mỗi dòng chỉ vào một combo, chọn combo giảm nhiều nhất', () => {
    const q = computeQuote(
      input({
        lines: [
          {
            key: 1,
            skuId: 11,
            productId: 1,
            shopId: SHOP_A,
            basePrice: 100_000,
            quantity: 2,
          },
          {
            key: 2,
            skuId: 21,
            productId: 2,
            shopId: SHOP_A,
            basePrice: 100_000,
            quantity: 1,
          },
        ],
        combos: [
          combo({ promotionId: 201, kind: 'MULTI_BUY', buyQty: 2, percent: 5 }),
          combo({
            promotionId: 202,
            kind: 'BUY_X_GET_Y',
            buyQty: 2,
            getQty: 1,
          }),
        ],
      }),
    );
    expect(q.shops[0].combos).toEqual([
      { promotionId: 202, name: 'Combo', discount: 100_000 },
    ]);
    expect(q.shops[0].comboDiscount).toBe(100_000);
  });
});

describe('bước 3–4 — voucher', () => {
  const lines = [
    {
      key: 1,
      skuId: 11,
      productId: 1,
      shopId: SHOP_A,
      basePrice: 300_000,
      quantity: 1,
    },
    {
      key: 2,
      skuId: 21,
      productId: 2,
      shopId: SHOP_A,
      basePrice: 100_000,
      quantity: 1,
    },
  ];

  it('chưa đủ đơn tối thiểu → báo lỗi, không giảm', () => {
    const q = computeQuote(
      input({
        lines,
        vouchers: [
          voucher({
            code: 'MIN500',
            kind: 'AMOUNT',
            amount: 50_000,
            minOrderValue: 500_000,
          }),
        ],
      }),
    );
    expect(q.shops[0].voucherDiscount).toBe(0);
    expect(q.voucherErrors[0].code).toBe('MIN500');
    expect(q.voucherErrors[0].reason).toContain('Đơn tối thiểu');
  });

  it('giảm tiền cố định lớn hơn tiền hàng → chặn ở tiền hàng', () => {
    const q = computeQuote(
      input({
        lines,
        vouchers: [voucher({ code: 'BIG', kind: 'AMOUNT', amount: 1_000_000 })],
      }),
    );
    expect(q.shops[0].voucherDiscount).toBe(400_000);
    expect(q.shops[0].total).toBe(0);
  });

  it('voucher chia về dòng theo tỉ lệ, tổng khớp', () => {
    const q = computeQuote(
      input({
        lines,
        vouchers: [voucher({ code: 'G10', kind: 'PERCENT', percent: 10 })],
      }),
    );
    expect(q.lines.map((l) => l.voucherDiscount)).toEqual([30_000, 10_000]);
    expect(q.shops[0].total).toBe(360_000);
  });

  it('voucher theo sản phẩm chỉ tính trên các sản phẩm đó', () => {
    const q = computeQuote(
      input({
        lines,
        vouchers: [
          voucher({
            code: 'SP2',
            kind: 'PERCENT',
            percent: 50,
            productIds: [2],
          }),
        ],
      }),
    );
    expect(q.lines[0].voucherDiscount).toBe(0);
    expect(q.lines[1].voucherDiscount).toBe(50_000);
  });

  it('hai voucher giảm giá cùng shop → mã thứ hai bị từ chối', () => {
    const q = computeQuote(
      input({
        lines,
        vouchers: [
          voucher({ code: 'A1', kind: 'AMOUNT', amount: 10_000 }),
          voucher({
            promotionId: 102,
            code: 'A2',
            kind: 'AMOUNT',
            amount: 20_000,
          }),
        ],
      }),
    );
    expect(q.shops[0].voucherDiscount).toBe(10_000);
    expect(q.voucherErrors).toEqual([
      {
        code: 'A2',
        reason: 'Mỗi shop chỉ dùng 1 voucher giảm giá cho một đơn.',
      },
    ]);
  });

  it('mã đứng trước không đủ đơn tối thiểu thì không chiếm chỗ mã sau', () => {
    const q = computeQuote(
      input({
        lines,
        vouchers: [
          voucher({
            code: 'MIN1M',
            kind: 'PERCENT',
            percent: 10,
            minOrderValue: 1_000_000,
          }),
          voucher({
            promotionId: 102,
            code: 'GIAM20K',
            kind: 'AMOUNT',
            amount: 20_000,
          }),
          voucher({
            promotionId: 103,
            code: 'GIAM30K',
            kind: 'AMOUNT',
            amount: 30_000,
          }),
        ],
      }),
    );
    expect(q.shops[0].voucher?.code).toBe('GIAM20K');
    expect(q.shops[0].voucherDiscount).toBe(20_000);
    expect(q.voucherErrors.map((e) => e.code)).toEqual(['MIN1M', 'GIAM30K']);
    expect(q.voucherErrors[1].reason).toBe(
      'Mỗi shop chỉ dùng 1 voucher giảm giá cho một đơn.',
    );
  });

  it('voucher của shop không có trong giỏ, mã không tồn tại, mã không đủ điều kiện → báo lỗi', () => {
    const q = computeQuote(
      input({
        lines,
        unknownCodes: ['NOPE'],
        vouchers: [
          voucher({ code: 'OTHER', kind: 'AMOUNT', amount: 1, shopId: SHOP_B }),
          voucher({
            code: 'USED',
            kind: 'AMOUNT',
            amount: 1,
            eligible: false,
            ineligibleReason: 'Bạn đã dùng hết lượt.',
          }),
        ],
      }),
    );
    expect(q.voucherErrors.map((e) => e.code).sort()).toEqual([
      'NOPE',
      'OTHER',
      'USED',
    ]);
    expect(q.shops[0].voucherDiscount).toBe(0);
  });

  it('giỏ hai shop: voucher chỉ giảm cho shop của nó', () => {
    const q = computeQuote(
      input({
        lines: [
          ...lines,
          {
            key: 3,
            skuId: 31,
            productId: 9,
            shopId: SHOP_B,
            basePrice: 1_000_000,
            quantity: 1,
          },
        ],
        vouchers: [voucher({ code: 'G10', kind: 'PERCENT', percent: 10 })],
      }),
    );
    const a = q.shops.find((s) => s.shopId === SHOP_A)!;
    const b = q.shops.find((s) => s.shopId === SHOP_B)!;
    expect(a.voucherDiscount).toBe(40_000);
    expect(b.voucherDiscount).toBe(0);
    expect(q.totals.total).toBe(360_000 + 1_000_000);
  });

  it('voucher giảm giá và freeship dùng cùng lúc; phí ship 0 thì freeship giảm 0 nhưng vẫn hợp lệ', () => {
    const q = computeQuote(
      input({
        lines,
        vouchers: [
          voucher({ code: 'G10', kind: 'PERCENT', percent: 10 }),
          voucher({ promotionId: 101, code: 'SHIP', kind: 'FREESHIP' }),
        ],
      }),
    );
    expect(q.shops[0].voucher?.code).toBe('G10');
    expect(q.shops[0].freeship).toEqual({
      promotionId: 101,
      code: 'SHIP',
      discount: 0,
    });
    expect(q.voucherErrors).toEqual([]);
  });

  it('freeship không vượt phí ship', () => {
    const q = computeQuote(
      input({
        lines,
        vouchers: [voucher({ code: 'SHIP', kind: 'FREESHIP' })],
        shippingFeeByShop: { [SHOP_A]: 25_000 },
      }),
    );
    expect(q.shops[0].shippingDiscount).toBe(25_000);
    expect(q.shops[0].total).toBe(400_000);
  });
});
