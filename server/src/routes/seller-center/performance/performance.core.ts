/**
 * Đo hiệu quả (GĐ7.8). Hàm thuần để unit test.
 */

export interface FunnelInput {
  views: number;
  cartAdds: number;
  orders: number;
  delivered: number;
}

const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 1000) / 10 : 0);

/** Tỉ lệ bước sau / bước trước; null khi không so được (bước trước = 0 hoặc nhỏ hơn bước sau, vd đơn
 * đặt trước khi bắt đầu đếm lượt xem/thêm giỏ) để không hiện tỉ lệ > 100% gây hiểu nhầm. */
const rate = (n: number, d: number) => (d > 0 && n <= d ? pct(n, d) : null);

/** Phễu xem → giỏ → đặt → giao, kèm tỉ lệ chuyển đổi từng bước và toàn phễu. */
export function funnel(f: FunnelInput) {
  return {
    steps: [
      { key: 'views', label: 'Lượt xem sản phẩm', value: f.views, rate: null as number | null },
      { key: 'cartAdds', label: 'Thêm vào giỏ', value: f.cartAdds, rate: rate(f.cartAdds, f.views) },
      { key: 'orders', label: 'Đặt hàng', value: f.orders, rate: rate(f.orders, f.cartAdds) },
      { key: 'delivered', label: 'Giao thành công', value: f.delivered, rate: rate(f.delivered, f.orders) },
    ],
    overall: rate(f.delivered, f.views),
  };
}

export type ProgramType = 'VOUCHER' | 'DISCOUNT' | 'FLASH_SALE' | 'COMBO';

export interface ReportOrder {
  id: number;
  userId: number;
  status: string;
  totalAmount: number;
  productDiscount: number;
  comboDiscount: number;
  voucherDiscount: number;
  shippingDiscount: number;
  promotionIds: number[];
}

export interface ReportPromotion {
  id: number;
  name: string;
  type: ProgramType;
  campaignName: string | null;
}

/**
 * Báo cáo từng chương trình: số đơn, doanh thu (đơn chưa hủy), tiền giảm, khách mới / khách cũ.
 * Tiền giảm của voucher/flash sale lấy từ lượt dùng ghi nhận (`redeemedDiscount`) nếu có; giảm giá/combo
 * lấy theo cột giảm của đơn (đơn áp nhiều chương trình cùng loại thì cộng cho từng chương trình).
 * `firstOrderOf`: đơn đầu tiên (chưa hủy) của từng người mua tại shop → đơn đó là "khách mới".
 */
export function programReport(
  orders: ReportOrder[],
  promotions: ReportPromotion[],
  firstOrderOf: Map<number, number>,
  redeemedDiscount: Map<number, number> = new Map(),
) {
  const valid = orders.filter((o) => o.status !== 'CANCELLED');
  const rows = promotions.map((p) => {
    const os = valid.filter((o) => o.promotionIds.includes(p.id));
    const fromOrders = os.reduce(
      (s, o) =>
        s +
        (p.type === 'COMBO'
          ? o.comboDiscount
          : p.type === 'VOUCHER'
            ? o.voucherDiscount + o.shippingDiscount
            : o.productDiscount),
      0,
    );
    const newBuyers = os.filter((o) => firstOrderOf.get(o.userId) === o.id).length;
    return {
      promotionId: p.id,
      name: p.name,
      type: p.type,
      campaignName: p.campaignName,
      orders: os.length,
      revenue: os.reduce((s, o) => s + o.totalAmount, 0),
      discount: redeemedDiscount.get(p.id) ?? fromOrders,
      newBuyers,
      returningBuyers: os.length - newBuyers,
    };
  });
  return rows.filter((r) => r.orders > 0).sort((a, b) => b.revenue - a.revenue);
}
