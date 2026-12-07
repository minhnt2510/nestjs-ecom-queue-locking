import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Store } from 'lucide-react';
import { orderTotal } from '@/features/orders/components/OrderTotals';
import {
  buyerOrderControllerFindOne,
  getBuyerOrderControllerFindOneQueryKey,
} from '@/api/hooks';
import {
  formatVND,
  orderStatusClass,
  orderStatusLabel,
} from '@/utils/format';
import { tr } from '@/lib/i18n';

const PAYMENT_LABEL: Record<string, string> = {
  COD: tr('checkout.thanh_toan_khi_nhan_hang'),
  VNPAY: tr('checkout.da_thanh_toan_qua_vnpay'),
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
      // Cùng khóa cache với trang chi tiết đơn (useBuyerOrderControllerFindOne) nên phải lưu
      // nguyên AxiosResponse như hook sinh ra, rồi bóc `.data` bằng select. Lưu sẵn object đơn
      // khiến trang chi tiết đọc `.data` ra undefined -> trống cho tới khi F5.
      queryKey: getBuyerOrderControllerFindOneQueryKey(id),
      queryFn: ({ signal }: { signal: AbortSignal }) => buyerOrderControllerFindOne(id, { signal }),
      select: (res: Awaited<ReturnType<typeof buyerOrderControllerFindOne>>) => res.data,
    })),
  });

  const loading = results.some((r) => r.isPending);
  const orders = results.flatMap((r) => (r.data ? [r.data] : []));
  const failed = results.filter((r) => r.isError).length;
  const grandTotal = orders.reduce(
    (sum, o) => sum + orderTotal(o),
    0,
  );

  if (ids.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-sm text-ink-soft">
        {tr('checkout.khong_co_thong_tin_don_hang')} <Link to="/orders" className="font-semibold text-accent hover:underline">{tr('checkout.xem_don_cua_toi')}</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8">
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 shrink-0 text-success" />
        <div>
          <h1 className="page-title">{tr('checkout.dat_hang_thanh_cong')}</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {ids.length > 1
              ? tr('checkout.don_cua_ban_duoc_tach_thanh', { length: ids.length })
              : tr('checkout.cua_hang_se_xac_nhan_don')}
          </p>
        </div>
      </div>

      {loading ? (
        <p className="mt-6 text-sm text-ink-soft">{tr('checkout.dang_tai_thong_tin_don_hang')}</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {orders.map((order) => {
            const total = orderTotal(order);
            const itemCount = order.items.reduce((s, x) => s + x.quantity, 0);
            return (
              <li key={order.id} className="rounded-lg border border-line bg-paper-emit p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Store size={15} className="text-ink-soft" />
                    {order.seller?.shop?.name ?? tr('checkout.cua_hang')}
                  </p>
                  <span className={`badge ${orderStatusClass(order.status)}`}>
                    {orderStatusLabel(order.status)}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-end justify-between gap-2 text-sm">
                  <div className="text-ink-soft">
                    <p>
                      {tr('checkout.ma_don')} <span className="font-mono font-semibold text-ink">#{order.id}</span> · {itemCount} {tr('checkout.san_pham_2')}
                    </p>
                    <p className="mt-0.5 text-xs">
                      {PAYMENT_LABEL[order.paymentMethod ?? 'COD'] ?? order.paymentMethod}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="tnum font-bold text-accent">{formatVND(total)}</p>
                    <Link to={`/orders/${order.id}`} className="text-xs font-semibold text-accent hover:underline">
                      {tr('checkout.xem_chi_tiet')}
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
          {tr('checkout.khong_tai_duoc')} {failed} {tr('checkout.don_ban_van_co_the_xem')}
        </p>
      )}

      {!loading && orders.length > 1 && (
        <div className="mt-4 flex items-center justify-between border-t border-line pt-4 text-sm">
          <span className="text-ink-soft">{tr('checkout.tong')} {orders.length} {tr('checkout.don')}</span>
          <span className="tnum text-lg font-extrabold text-accent">{formatVND(grandTotal)}</span>
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/orders" className="btn btn--primary">
          <span className="btn-label">{tr('checkout.xem_don_cua_toi')}</span>
        </Link>
        <Link to="/store" className="btn btn--ghost">
          <span className="btn-label">{tr('checkout.tiep_tuc_mua_sam')}</span>
        </Link>
      </div>
    </div>
  );
}
