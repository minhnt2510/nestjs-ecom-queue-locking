import { formatVND } from '../../../shared/lib/format';

/** Tiền của đơn (v2): total = subtotal - discount + shippingFee; shippingFee đã trừ giảm phí ship. */
export interface OrderTotalsSource {
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
}

export function orderTotal(o: OrderTotalsSource): number {
  return o.total;
}

/** Bảng tạm tính → giảm giá → phí ship → tổng, dùng chung cho người mua và shop. */
export function OrderTotals({ order }: { order: OrderTotalsSource }) {
  const rows: Array<[string, number, 'minus' | 'plus']> = [
    ['Giảm giá (khuyến mãi, combo, voucher)', order.discount, 'minus'],
    ['Phí vận chuyển', order.shippingFee, 'plus'],
  ];
  return (
    <dl className="space-y-1.5 text-sm">
      <div className="flex items-baseline justify-between gap-4">
        <dt className="text-ink-soft">Tiền hàng</dt>
        <dd className="tnum text-ink">{formatVND(order.subtotal)}</dd>
      </div>
      {rows
        .filter(([, v]) => v > 0)
        .map(([label, v, sign]) => (
          <div key={label} className="flex items-baseline justify-between gap-4">
            <dt className="text-ink-soft">{label}</dt>
            <dd className={sign === 'minus' ? 'tnum font-semibold text-error' : 'tnum text-ink'}>
              {sign === 'minus' ? '-' : ''}
              {formatVND(v)}
            </dd>
          </div>
        ))}
      <div className="flex items-baseline justify-between gap-4 border-t border-line pt-2">
        <dt className="font-semibold text-ink">Tổng thanh toán</dt>
        <dd className="tnum text-xl font-extrabold text-accent">{formatVND(order.total)}</dd>
      </div>
    </dl>
  );
}
