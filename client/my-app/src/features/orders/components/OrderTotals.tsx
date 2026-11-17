import { formatVND } from '../../../shared/lib/format';

export interface OrderTotalsSource {
  itemsSubtotal?: number | null;
  productDiscount?: number | null;
  comboDiscount?: number | null;
  voucherDiscount?: number | null;
  shippingFee?: number | null;
  shippingDiscount?: number | null;
  totalAmount?: number | null;
  voucherCode?: string | null;
  snapshots: Array<{ price: number; quantity: number; discountAmount?: number | null }>;
}

/** Tổng tiền đơn theo các cột đã lưu (GĐ2–GĐ3); đơn cũ chưa có thì tính lại từ dòng hàng. */
export function orderTotal(o: OrderTotalsSource): number {
  return o.totalAmount ?? o.snapshots.reduce((s, i) => s + i.price * i.quantity, 0);
}

/** Bảng tạm tính → các khoản giảm → phí ship → tổng, dùng chung cho người mua và shop. */
export function OrderTotals({ order }: { order: OrderTotalsSource }) {
  const lineNet = order.snapshots.reduce((s, i) => s + i.price * i.quantity, 0);
  const lineDiscount = order.snapshots.reduce((s, i) => s + (i.discountAmount ?? 0), 0);
  const subtotal = order.itemsSubtotal ?? lineNet + lineDiscount;
  const rows: Array<[string, number, 'minus' | 'plus']> = [
    ['Giảm giá sản phẩm', order.productDiscount ?? (order.itemsSubtotal == null ? lineDiscount : 0), 'minus'],
    ['Ưu đãi combo', order.comboDiscount ?? 0, 'minus'],
    ['Voucher shop', order.voucherDiscount ?? 0, 'minus'],
    ['Phí vận chuyển', order.shippingFee ?? 0, 'plus'],
    ['Giảm phí vận chuyển', order.shippingDiscount ?? 0, 'minus'],
  ];
  return (
    <dl className="space-y-1.5 text-sm">
      <div className="flex items-baseline justify-between gap-4">
        <dt className="text-ink-soft">Tiền hàng</dt>
        <dd className="tnum text-ink">{formatVND(subtotal)}</dd>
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
      {order.voucherCode && (
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-ink-soft">Mã đã dùng</dt>
          <dd className="font-bold tracking-wide text-accent">{order.voucherCode}</dd>
        </div>
      )}
      <div className="flex items-baseline justify-between gap-4 border-t border-line pt-2">
        <dt className="font-semibold text-ink">Tổng thanh toán</dt>
        <dd className="tnum text-xl font-extrabold text-accent">{formatVND(orderTotal(order))}</dd>
      </div>
    </dl>
  );
}
