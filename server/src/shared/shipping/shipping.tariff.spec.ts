import { shippingFee, totalWeight, zoneOf, TARIFF } from './shipping.tariff.js';

const HN = { code: 'HA_NOI', region: 'NORTH' as const };
const HP = { code: 'HAI_PHONG', region: 'NORTH' as const };
const DN = { code: 'DA_NANG', region: 'CENTRAL' as const };
const HCM = { code: 'HO_CHI_MINH', region: 'SOUTH' as const };

describe('zoneOf', () => {
  it('cùng tỉnh, cùng miền, cận miền, xuyên miền', () => {
    expect(zoneOf(HN, HN)).toBe('SAME_PROVINCE');
    expect(zoneOf(HN, HP)).toBe('SAME_REGION');
    expect(zoneOf(DN, HCM)).toBe('NEAR_REGION');
    expect(zoneOf(HN, HCM)).toBe('CROSS_REGION');
  });
  it('không biết tỉnh lấy hàng → xuyên miền', () => {
    expect(zoneOf(null, HN)).toBe('CROSS_REGION');
  });
});

describe('totalWeight', () => {
  it('SKU chưa khai cân nặng tính 500 g', () => {
    expect(
      totalWeight([
        { weightGram: null, quantity: 2 },
        { weightGram: 220, quantity: 1 },
      ]),
    ).toBe(1_220);
  });
});

describe('shippingFee', () => {
  it('1 kg đầu đã gồm trong giá', () => {
    expect(shippingFee('SAME_PROVINCE', 1_000)).toBe(20_000);
    expect(shippingFee('SAME_REGION', 300)).toBe(30_000);
    expect(shippingFee('NEAR_REGION', 0)).toBe(35_000);
    expect(shippingFee('CROSS_REGION', 0)).toBe(45_000);
  });
  it('mỗi 500 g tiếp theo (làm tròn lên) +5.000đ', () => {
    expect(shippingFee('SAME_PROVINCE', 1_001)).toBe(25_000);
    expect(shippingFee('SAME_PROVINCE', 1_500)).toBe(25_000);
    expect(shippingFee('CROSS_REGION', 2_600)).toBe(
      45_000 + 4 * TARIFF.stepFee,
    );
  });
});
