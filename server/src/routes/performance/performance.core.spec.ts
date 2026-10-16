import { funnel, programReport, type ReportOrder } from './performance.core.js';

describe('funnel', () => {
  it('tỉ lệ từng bước và toàn phễu', () => {
    const f = funnel({ views: 1000, cartAdds: 120, orders: 30, delivered: 24 });
    expect(f.steps.map((s) => s.rate)).toEqual([null, 12, 25, 80]);
    expect(f.overall).toBe(2.4);
    expect(funnel({ views: 0, cartAdds: 0, orders: 0, delivered: 0 }).overall).toBeNull();
    // đơn nhiều hơn lượt thêm giỏ (dữ liệu trước khi đếm) → không hiện tỉ lệ
    expect(funnel({ views: 14, cartAdds: 0, orders: 130, delivered: 47 }).steps.map((s) => s.rate)).toEqual([null, 0, null, 36.2]);
  });
});

const order = (id: number, userId: number, ids: number[], extra: Partial<ReportOrder> = {}): ReportOrder => ({
  id,
  userId,
  status: 'DELIVERED',
  totalAmount: 100_000,
  productDiscount: 10_000,
  comboDiscount: 5_000,
  voucherDiscount: 7_000,
  shippingDiscount: 0,
  promotionIds: ids,
  ...extra,
});

describe('programReport', () => {
  const promos = [
    { id: 1, name: 'Voucher 7K', type: 'VOUCHER' as const, campaignName: null },
    { id: 2, name: 'Combo 2 món', type: 'COMBO' as const, campaignName: null },
    { id: 3, name: 'Flash sàn', type: 'FLASH_SALE' as const, campaignName: 'Flash sale 11.11' },
  ];
  it('đơn, doanh thu, tiền giảm, khách mới/cũ; bỏ đơn hủy và chương trình không có đơn', () => {
    const rows = programReport(
      [order(10, 1, [1, 2]), order(11, 2, [1]), order(12, 1, [1]), order(13, 3, [1], { status: 'CANCELLED' })],
      promos,
      new Map([[1, 10], [2, 11]]),
    );
    expect(rows.map((r) => r.promotionId)).toEqual([1, 2]);
    expect(rows[0]).toEqual({ promotionId: 1, name: 'Voucher 7K', type: 'VOUCHER', campaignName: null, orders: 3, revenue: 300_000, discount: 21_000, newBuyers: 2, returningBuyers: 1 });
    expect(rows[1].discount).toBe(5_000);
  });
  it('ưu tiên tiền giảm ghi nhận từ lượt dùng', () => {
    const rows = programReport([order(20, 5, [3])], promos, new Map(), new Map([[3, 42_000]]));
    expect(rows[0].discount).toBe(42_000);
    expect(rows[0].campaignName).toBe('Flash sale 11.11');
  });
});
