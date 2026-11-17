import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, PackageCheck, ShieldAlert } from 'lucide-react';
import { orderVerifyControllerVerify } from '../../../api/hooks';
import { formatDateTime, orderStatusClass, orderStatusLabel, shipmentStatusLabel } from '../../../shared/lib/format';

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

  if (isLoading) return <div className="mx-auto max-w-lg px-4 py-16 text-center text-sm text-ink-soft">Đang xác minh…</div>;

  if (isError || !data?.valid) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-lg bg-white p-6 text-center shadow-[var(--shadow-card)]">
          <ShieldAlert className="mx-auto text-red-600" size={44} />
          <h1 className="mt-3 text-xl font-bold text-ink">Không xác minh được nhãn</h1>
          <p className="mt-2 text-sm text-ink-soft">
            Mã QR không hợp lệ hoặc nhãn không do sàn phát hành. Không nên nhận hàng hay thanh toán khi chưa liên hệ shop hoặc tổng đài 1900 1234.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <div className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="shrink-0 text-emerald-600" size={36} />
          <div>
            <h1 className="text-lg font-bold text-ink">Nhãn hợp lệ — đơn #{data.orderId}</h1>
            <p className="text-xs text-ink-soft">Nhãn do sàn phát hành, thông tin dưới đây lấy trực tiếp từ hệ thống.</p>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          <dt className="text-ink-soft">Trạng thái</dt>
          <dd><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${orderStatusClass(data.status ?? '')}`}>{orderStatusLabel(data.status ?? '')}</span></dd>
          <dt className="text-ink-soft">Gian hàng</dt>
          <dd className="font-medium text-ink">{data.shopName ?? '—'}</dd>
          <dt className="text-ink-soft">Người nhận</dt>
          <dd className="text-ink">{data.receiverName ?? '—'} · {data.receiverPhone ?? ''}</dd>
          {data.trackingCode && (
            <>
              <dt className="text-ink-soft">Mã vận đơn</dt>
              <dd className="font-mono text-ink">{data.trackingCode}{data.shipmentStatus ? ` · ${shipmentStatusLabel(data.shipmentStatus)}` : ''}</dd>
            </>
          )}
          <dt className="text-ink-soft">Ngày đặt</dt>
          <dd className="text-ink">{data.createdAt ? formatDateTime(data.createdAt) : '—'}</dd>
          {data.deliveredAt && (
            <>
              <dt className="text-ink-soft">Đã giao lúc</dt>
              <dd className="text-ink">{formatDateTime(data.deliveredAt)}</dd>
            </>
          )}
          <dt className="text-ink-soft">Thanh toán</dt>
          <dd className="text-ink">{data.paymentMethod === 'COD' ? 'Tiền mặt khi nhận (COD)' : data.paymentMethod}</dd>
        </dl>

        <div className="mt-5 border-t border-line pt-4">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-ink"><PackageCheck size={16} />Đối chiếu kiện hàng ({data.itemCount} món)</h2>
          <ul className="mt-2 divide-y divide-line text-sm">
            {(data.items ?? []).map((i, idx) => (
              <li key={idx} className="flex justify-between gap-3 py-1.5">
                <span className="text-ink">{i.productName}<span className="block text-xs text-ink-soft">{i.skuValue}</span></span>
                <span className="shrink-0 font-semibold text-ink">× {i.quantity}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 rounded-md bg-paper-emit p-3 text-xs text-ink-soft">
            Kiểm tra đúng sản phẩm, phân loại và số lượng trước khi ký nhận. Nếu kiện hàng không khớp, từ chối nhận và báo cho shop qua mục Chat hoặc tổng đài 1900 1234.
          </p>
        </div>
      </div>
    </div>
  );
}
