import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Store } from 'lucide-react';
import {
  buyerOrderControllerFindOne,
  getBuyerOrderControllerFindOneQueryKey,
} from '../../api/hooks';
import {
  formatVND,
  orderStatusClass,
  orderStatusLabel,
} from '../../lib/format';

const PAYMENT_LABEL: Record<string, string> = {
  COD: 'Thanh toán khi nhận hàng',
  VNPAY: 'Đã thanh toán qua VNPAY',
  VIETQR: 'VietQR',
};

/**
 * Kết quả checkout nhiều shop: mỗi shop một đơn, xử lý độc lập (Đ1.4).
 * Nhận danh sách mã đơn qua `?orders=12,13` để tải lại trang vẫn xem được.
 */
export function CheckoutResultPage() {
  const [params] = useSearchParams();
  const ids = useMemo(
    () =>
      [...new Set((params.get('orders') ?? '').split(','))]
        .map(Number)
        .filter((id) => Number.isInteger(id) && id > 0),
    [params],
  );

  const results = useQueries({
    queries: ids.map((id) => ({
      queryKey: getBuyerOrderControllerFindOneQueryKey(id),
      queryFn: async () => (await buyerOrderControllerFindOne(id)).data,
    })),
  });

  const loading = results.some((r) => r.isPending);
  const orders = results.flatMap((r) => (r.data ? [r.data] : []));
  const failed = results.filter((r) => r.isError).length;
  const grandTotal = orders.reduce(
    (sum, o) => sum + o.snapshots.reduce((s, x) => s + x.price * x.quantity, 0),
    0,
  );

  if (ids.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-sm text-ink-soft">
        Không có thông tin đơn hàng. <Link to="/orders" className="font-semibold text-accent hover:underline">Xem đơn của tôi</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8">
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600" />
        <div>
          <h1 className="page-title">Đặt hàng thành công</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {ids.length > 1
              ? `Đơn của bạn được tách thành ${ids.length} đơn theo từng cửa hàng. Mỗi cửa hàng xác nhận và giao đơn của mình độc lập.`
              : 'Cửa hàng sẽ xác nhận đơn của bạn trong thời gian sớm nhất.'}
          </p>
        </div>
      </div>

      {loading ? (
        <p className="mt-6 text-sm text-ink-soft">Đang tải thông tin đơn hàng…</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {orders.map((order) => {
            const total = order.snapshots.reduce((s, x) => s + x.price * x.quantity, 0);
            const itemCount = order.snapshots.reduce((s, x) => s + x.quantity, 0);
            return (
              <li key={order.id} className="rounded-lg border border-line bg-paper-emit p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Store size={15} className="text-ink-soft" />
                    {order.createdBy?.shopName ?? 'Cửa hàng'}
                  </p>
                  <span className={`badge ${orderStatusClass(order.status)}`}>
                    {orderStatusLabel(order.status)}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-end justify-between gap-2 text-sm">
                  <div className="text-ink-soft">
                    <p>
                      Mã đơn <span className="font-mono font-semibold text-ink">#{order.id}</span> · {itemCount} sản phẩm
                    </p>
                    <p className="mt-0.5 text-xs">
                      {PAYMENT_LABEL[order.paymentMethod ?? 'COD'] ?? order.paymentMethod}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="tnum font-bold text-accent">{formatVND(total)}</p>
                    <Link to={`/orders/${order.id}`} className="text-xs font-semibold text-accent hover:underline">
                      Xem chi tiết
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {failed > 0 && (
        <p className="mt-3 text-xs text-error">
          Không tải được {failed} đơn. Bạn vẫn có thể xem tại trang Đơn của tôi.
        </p>
      )}

      {!loading && orders.length > 1 && (
        <div className="mt-4 flex items-center justify-between border-t border-line pt-4 text-sm">
          <span className="text-ink-soft">Tổng {orders.length} đơn</span>
          <span className="tnum text-lg font-extrabold text-accent">{formatVND(grandTotal)}</span>
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/orders" className="btn btn--primary">
          <span className="btn-label">Xem đơn của tôi</span>
        </Link>
        <Link to="/products" className="btn btn--ghost">
          <span className="btn-label">Tiếp tục mua sắm</span>
        </Link>
      </div>
    </div>
  );
}
