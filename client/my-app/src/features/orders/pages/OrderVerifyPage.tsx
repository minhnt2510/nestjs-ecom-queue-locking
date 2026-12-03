import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, PackageCheck, ShieldAlert } from 'lucide-react';
import { orderVerifyControllerVerify } from '@/api/hooks';
import { formatDateTime, orderStatusClass, orderStatusLabel, shipmentStatusLabel } from '@/utils/format';
import { tr } from '@/lib/i18n';

interface VerifyResult {
  valid: boolean;
  orderId?: number;
  status?: string;
  createdAt?: string;
  deliveredAt?: string | null;
  paymentMethod?: string;
  shopName?: string | null;
  receiverName?: string | null;
  receiverPhone?: string | null;
  trackingCode?: string | null;
  shipmentStatus?: string | null;
  items?: Array<{ productName: string; skuValue: string; quantity: number }>;
  itemCount?: number;
}

/**
 * Trang mở ra khi quét QR trên nhãn vận đơn (công khai, không cần đăng nhập).
 * Xác minh nhãn do sàn phát hành và giúp người nhận / shipper đối chiếu kiện hàng thực tế với đơn trên hệ thống.
 */
export function OrderVerifyPage() {
  const id = Number(useParams<{ id: string }>().id);
  const [params] = useSearchParams();
  const code = params.get('c') ?? '';
  const { data, isLoading, isError } = useQuery({
    queryKey: ['/public/orders/verify', id, code],
    queryFn: async () => (await orderVerifyControllerVerify(id, { c: code })).data as unknown as VerifyResult,
    enabled: Number.isFinite(id) && id > 0,
    retry: false,
  });

  if (isLoading) return <div className="mx-auto max-w-lg px-4 py-16 text-center text-sm text-ink-soft">{tr('orders.dang_xac_minh')}</div>;

  if (isError || !data?.valid) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-lg bg-white p-6 text-center shadow-[var(--shadow-card)]">
          <ShieldAlert className="mx-auto text-accent" size={44} />
          <h1 className="mt-3 text-xl font-bold text-ink">{tr('orders.khong_xac_minh_duoc_nhan')}</h1>
          <p className="mt-2 text-sm text-ink-soft">
            {tr('orders.ma_qr_khong_hop_le_hoac')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <div className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="shrink-0 text-success" size={36} />
          <div>
            <h1 className="text-lg font-bold text-ink">{tr('orders.nhan_hop_le_don')}{data.orderId}</h1>
            <p className="text-xs text-ink-soft">{tr('orders.nhan_do_san_phat_hanh_thong')}</p>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          <dt className="text-ink-soft">{tr('orders.trang_thai')}</dt>
          <dd><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${orderStatusClass(data.status ?? '')}`}>{orderStatusLabel(data.status ?? '')}</span></dd>
          <dt className="text-ink-soft">{tr('orders.gian_hang_2')}</dt>
          <dd className="font-medium text-ink">{data.shopName ?? '—'}</dd>
          <dt className="text-ink-soft">{tr('orders.nguoi_nhan')}</dt>
          <dd className="text-ink">{data.receiverName ?? '—'} · {data.receiverPhone ?? ''}</dd>
          {data.trackingCode && (
            <>
              <dt className="text-ink-soft">{tr('orders.ma_van_don')}</dt>
              <dd className="font-mono text-ink">{data.trackingCode}{data.shipmentStatus ? ` · ${shipmentStatusLabel(data.shipmentStatus)}` : ''}</dd>
            </>
          )}
          <dt className="text-ink-soft">{tr('orders.ngay_dat')}</dt>
          <dd className="text-ink">{data.createdAt ? formatDateTime(data.createdAt) : '—'}</dd>
          {data.deliveredAt && (
            <>
              <dt className="text-ink-soft">{tr('orders.da_giao_luc')}</dt>
              <dd className="text-ink">{formatDateTime(data.deliveredAt)}</dd>
            </>
          )}
          <dt className="text-ink-soft">{tr('orders.thanh_toan')}</dt>
          <dd className="text-ink">{data.paymentMethod === 'COD' ? tr('orders.tien_mat_khi_nhan_cod') : data.paymentMethod}</dd>
        </dl>

        <div className="mt-5 border-t border-line pt-4">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-ink"><PackageCheck size={16} />{tr('orders.doi_chieu_kien_hang')}{data.itemCount} {tr('orders.mon')}</h2>
          <ul className="mt-2 divide-y divide-line text-sm">
            {(data.items ?? []).map((i, idx) => (
              <li key={idx} className="flex justify-between gap-3 py-1.5">
                <span className="text-ink">{i.productName}<span className="block text-xs text-ink-soft">{i.skuValue}</span></span>
                <span className="shrink-0 font-semibold text-ink">× {i.quantity}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 rounded-md bg-paper-emit p-3 text-xs text-ink-soft">
            {tr('orders.kiem_tra_dung_san_pham_phan')}
          </p>
        </div>
      </div>
    </div>
  );
}
