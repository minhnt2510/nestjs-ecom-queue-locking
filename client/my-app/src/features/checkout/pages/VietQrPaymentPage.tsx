import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { ExternalLink, RefreshCw, ShieldCheck, AlertTriangle, Clock3, Copy, Landmark } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../../../shared/ui/Button';
import { formatVND } from '../../../shared/lib/format';

type Payment = {
  id: number;
  status: 'PENDING' | 'PAID' | 'EXPIRED' | 'REFUND_REQUIRED' | 'REFUNDED' | 'FAILED';
  amount: number;
  expiresAt: string;
  checkoutUrl: string | null;
  qrDataUrl: string | null;
  transferContent: string | null;
  receivingAccountNo: string | null;
  receivingAccountName: string | null;
  receivingBankBin: string | null;
  orderId: number | null;
  orderIds?: number[];
  failureReason: string | null;
  items: Array<{ id: number; productName: string; price: number; quantity: number }>;
};

/** Tên ngân hàng theo mã BIN (Napas) cho các ngân hàng SePay hỗ trợ; mã khác thì hiện mã BIN. */
const BANK_NAME: Record<string, string> = {
  '970436': 'Vietcombank', '970422': 'MB Bank', '970416': 'ACB', '970418': 'BIDV', '970415': 'VietinBank', '970423': 'TPBank',
  '970432': 'VPBank', '970403': 'Sacombank', '970426': 'MSB', '970452': 'KienlongBank', '970424': 'Shinhan Bank', '970448': 'OCB',
};

function CopyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 text-sm">
      <span className="text-ink-soft">{label}</span>
      <span className="flex items-center gap-2">
        <strong className="tnum text-right text-ink">{value}</strong>
        <button type="button" aria-label={`Chép ${label}`} className="rounded p-1 text-ink-soft hover:bg-paper-emit hover:text-accent" onClick={() => { void navigator.clipboard?.writeText(value); toast.success(`Đã chép ${label.toLowerCase()}`); }}>
          <Copy size={14} />
        </button>
      </span>
    </div>
  );
}

const statusText: Record<Payment['status'], string> = {
  PENDING: 'Đang chờ thanh toán', PAID: 'Thanh toán thành công', EXPIRED: 'Mã QR đã hết hạn',
  REFUND_REQUIRED: 'Đang chờ hoàn tiền', REFUNDED: 'Đã hoàn tiền', FAILED: 'Thanh toán không thành công',
};

export function VnpayPaymentPage() {
  const { id } = useParams<{ id: string }>();
  const paymentId = Number(id);
  const navigate = useNavigate();
  const location = useLocation();
  const client = useQueryClient();
  const paymentQuery = useQuery({
    queryKey: ['/buyer/payments', paymentId],
    queryFn: async () => (await axios.get<Payment>(`/buyer/payments/${paymentId}`)).data,
    enabled: Number.isInteger(paymentId),
    refetchInterval: (query) => query.state.data?.status === 'PENDING' ? 3_000 : false,
  });
  const payment = paymentQuery.data;
  const refreshCheckout = useMutation({
    mutationFn: async () => (await axios.post<Payment>(`/buyer/payments/${paymentId}/checkout`)).data,
    onSuccess: (updated) => {
      client.setQueryData(['/buyer/payments', paymentId], updated);
      if (updated.checkoutUrl) window.location.assign(updated.checkoutUrl);
    },
  });
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);
  const seconds = payment ? Math.max(0, Math.ceil((new Date(payment.expiresAt).getTime() - now) / 1000)) : 0;

  useEffect(() => {
    if (payment?.status === 'PAID' && payment.orderId) {
      client.invalidateQueries({ queryKey: ['/cart'] });
      client.invalidateQueries({ queryKey: ['/buyer/orders'] });
      // Một lần thanh toán có thể tạo nhiều đơn (mỗi shop một đơn).
      const ids = payment.orderIds?.length ? payment.orderIds : [payment.orderId];
      navigate(`/checkout/success?orders=${ids.join(',')}`, { replace: true });
    }
  }, [payment?.status, payment?.orderId, payment?.orderIds, client, navigate]);

  if (paymentQuery.isPending) return <p className="mx-auto max-w-xl px-4 py-12 text-sm text-ink-soft">Đang tải thông tin thanh toán…</p>;
  if (paymentQuery.isError || !payment) return <p className="mx-auto max-w-xl px-4 py-12 text-sm text-error">Không tìm thấy giao dịch thanh toán.</p>;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = String(seconds % 60).padStart(2, '0');
  const returnedFromVnpay = new URLSearchParams(location.search).get('returned') === '1';
  const returnCheckFailed = new URLSearchParams(location.search).get('returnCheck') === 'failed';
  // Window from expiresAt − 15' (reserve) để biết đã chờ IPN bao lâu.
  const intentStartedAt = payment.expiresAt ? new Date(new Date(payment.expiresAt).getTime() - 15 * 60 * 1000) : null;
  const secondsWaiting = intentStartedAt ? Math.max(0, Math.floor((now - intentStartedAt.getTime()) / 1000)) : 0;
  const showWaitingForIpn = payment.status === 'PENDING' && secondsWaiting >= 60;
  const canRecreate = (payment.status === 'FAILED' || payment.status === 'EXPIRED') && seconds > 0;
  const terminal = payment.status !== 'PENDING';
  // Giao dịch chuyển khoản VietQR (có ảnh QR) hay mở cổng VNPAY
  const isQr = Boolean(payment.qrDataUrl);

  return <main className="mx-auto max-w-xl px-4 py-8">
    <div className="rounded-xl bg-white p-6 shadow-[var(--shadow-card)]">
      <div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 text-accent" /><div><h1 className="page-title">{isQr ? 'Chuyển khoản VietQR' : 'Thanh toán VNPAY'}</h1><p className="mt-1 text-sm text-ink-soft">{statusText[payment.status]}</p></div></div>
      <div className="mt-6 rounded-lg bg-paper-emit p-4"><p className="text-sm text-ink-soft">Tổng cần thanh toán</p><p className="tnum mt-1 text-3xl font-extrabold text-accent">{formatVND(payment.amount)}</p>{payment.status === 'PENDING' && <p className="mt-2 text-sm font-semibold text-ink">Mã giữ hàng còn {minutes}:{remainingSeconds}</p>}</div>
      {isQr && payment.status === 'PENDING' && (
        <div className="mt-5 rounded-xl border border-line p-4">
          <div className="flex flex-col items-center">
            <img src={payment.qrDataUrl!} alt="Mã VietQR chuyển khoản" className="h-64 w-64 rounded-lg bg-white object-contain" />
            <p className="mt-2 text-center text-xs text-ink-soft">Mở app ngân hàng bất kỳ → Quét QR. Số tiền và nội dung đã điền sẵn, đừng sửa nội dung.</p>
          </div>
          <div className="mt-3 divide-y divide-line border-t border-line">
            <div className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="text-ink-soft">Ngân hàng</span>
              <strong className="flex items-center gap-1.5 text-ink"><Landmark size={14} />{BANK_NAME[payment.receivingBankBin ?? ''] ?? payment.receivingBankBin}</strong>
            </div>
            {payment.receivingAccountNo && <CopyRow label="Số tài khoản" value={payment.receivingAccountNo} />}
            {payment.receivingAccountName && <div className="flex items-center justify-between gap-3 py-2 text-sm"><span className="text-ink-soft">Chủ tài khoản</span><strong className="text-ink">{payment.receivingAccountName}</strong></div>}
            <CopyRow label="Số tiền" value={String(payment.amount)} />
            {payment.transferContent && <CopyRow label="Nội dung" value={payment.transferContent} />}
          </div>
          <p className="mt-3 rounded-md bg-gold-soft px-3 py-2 text-xs font-medium text-ink">Chuyển <b>đúng số tiền</b> và <b>đúng nội dung</b>. Đơn tự xác nhận trong vài giây sau khi tiền vào tài khoản; trang này tự cập nhật.</p>
        </div>
      )}
      {!isQr && showWaitingForIpn && (
        <div className="mt-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <Clock3 className="mt-0.5 flex-shrink-0" size={16} />
          <p className="text-sm leading-relaxed">Hệ thống đang chờ IPN từ VNPay. Nếu bạn đã hoàn tất thanh toán ở cổng, vui lòng bấm <strong>Kiểm tra lại trạng thái</strong> sau vài giây. IPN có thể tới chậm trong môi trường sandbox.</p>
        </div>
      )}
      {!isQr && payment.status === 'PENDING' && <div className="mt-5 rounded-xl border border-line bg-paper-emit p-4"><p className="text-sm font-semibold text-ink">Thanh toán tại cổng VNPAY</p><p className="mt-1.5 text-sm leading-relaxed text-ink-soft">VNPAY hiển thị các phương thức đã hỗ trợ cho merchant, trong đó có quét QR khi kênh này được bật. Đơn hàng chỉ được tạo sau khi máy chủ xác minh phản hồi có chữ ký hợp lệ từ VNPAY.</p>{returnedFromVnpay && <p className="mt-3 rounded-md bg-gold-soft px-3 py-2 text-xs font-medium text-ink">{returnCheckFailed ? 'Không thể xác minh phản hồi trả về. Hệ thống tiếp tục chờ IPN; vui lòng không thanh toán lại.' : 'VNPAY đã chuyển bạn về sàn. Hệ thống đang cập nhật trạng thái thanh toán.'}</p>}</div>}
      <ul className="mt-5 divide-y divide-line border-y border-line">{payment.items.map((item) => <li key={item.id} className="flex justify-between gap-4 py-3 text-sm"><span>{item.productName} × {item.quantity}</span><strong className="tnum">{formatVND(item.price * item.quantity)}</strong></li>)}</ul>
      {(payment.status === 'FAILED' || payment.status === 'EXPIRED') && payment.failureReason && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-error/30 bg-error/5 p-4 text-sm text-error">
          <AlertTriangle className="mt-0.5 flex-shrink-0" size={16} />
          <span className="leading-relaxed">{payment.failureReason}</span>
        </div>
      )}
      {!isQr && payment.status === 'PENDING' && payment.checkoutUrl && <Button wide className="mt-6" loading={refreshCheckout.isPending} onClick={() => refreshCheckout.mutate()}><ExternalLink size={16} /> Mở cổng thanh toán VNPAY</Button>}
      {payment.status === 'PENDING' && <Button variant="ghost" wide className="mt-3" onClick={() => paymentQuery.refetch()}><RefreshCw size={16} /> Kiểm tra lại trạng thái</Button>}
      {!isQr && canRecreate && (
        <Button wide className="mt-6" loading={refreshCheckout.isPending} onClick={() => refreshCheckout.mutate()}>
          <ExternalLink size={16} /> Thử mở lại cổng VNPAY
        </Button>
      )}
      {terminal && <Link to="/cart" className="mt-3 block"><Button wide variant="ghost">Quay lại giỏ hàng</Button></Link>}
    </div>
  </main>;
}
