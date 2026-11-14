import {
  lineAmount,
  orderMerchandiseTotal,
  platformFee,
  sellerNet,
  toDong,
} from './money.js';
import { lineRefund } from '../../routes/logistics/returns/returns.core.js';

describe('money', () => {
  it('phí sàn 5% làm tròn lên, phí + phần shop nhận = doanh thu', () => {
    for (const gross of [
      0, 1, 19, 20, 21, 99_999, 149_000, 233_333, 31_341_000, 2_500_000_001,
    ]) {
      expect(platformFee(gross) + sellerNet(gross)).toBe(gross);
      expect(Number.isInteger(platformFee(gross))).toBe(true);
    }
    expect(platformFee(233_333)).toBe(11_667); // 11.666,65 → 11.667
    expect(sellerNet(31_341_000)).toBe(29_773_950);
  });

  it('từ chối số tiền không phải số nguyên đồng', () => {
    expect(() => platformFee(1.5)).toThrow();
    expect(() => platformFee(-1)).toThrow();
  });

  it('doanh thu đơn = tiền hàng sau giảm, không gồm phí ship', () => {
    expect(
      orderMerchandiseTotal({
        totalAmount: 490_000,
        shippingFee: 40_000,
        shippingDiscount: 0,
      }),
    ).toBe(450_000);
    expect(
      orderMerchandiseTotal({
        totalAmount: 450_000,
        shippingFee: 40_000,
        shippingDiscount: 40_000,
      }),
    ).toBe(450_000);
  });

  it('thành tiền dòng ưu tiên lineTotal, dòng cũ thì nhân đơn giá', () => {
    expect(lineAmount({ price: 33_333, quantity: 3, lineTotal: 100_000 })).toBe(
      100_000,
    );
    expect(lineAmount({ price: 50_000, quantity: 2, lineTotal: 0 })).toBe(
      100_000,
    );
    expect(lineAmount({ price: 50_000, quantity: 2 })).toBe(100_000);
  });

  it('đổi BigInt của ví sang số', () => {
    expect(toDong(2_500_000_001n)).toBe(2_500_000_001);
    expect(toDong(null)).toBe(0);
  });

  it('trả hết một dòng qua nhiều lần hoàn đúng bằng thành tiền dòng', () => {
    const line = {
      id: 1,
      skuId: 1,
      quantity: 3,
      price: 33_333,
      lineTotal: 100_000,
    };
    const a = lineRefund(line, 1, 0);
    const b = lineRefund(line, 2, 1);
    expect(a + b).toBe(100_000);
    expect(lineRefund(line, 3, 0)).toBe(100_000);
  });
});
