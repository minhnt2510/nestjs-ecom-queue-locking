import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { formatVND } from '../../lib/format';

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
  failureReason: string | null;
  items: Array<{ id: number; productName: string; price: number; quantity: number }>;
};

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
      navigate(`/orders/${payment.orderId}`, { replace: true });
    }
  }, [payment?.status, payment?.orderId, client, navigate]);

  if (paymentQuery.isPending) return <p className="mx-auto max-w-xl px-4 py-12 text-sm text-ink-soft">Đang tải thông tin thanh toán…</p>;
  if (paymentQuery.isError || !payment) return <p className="mx-auto max-w-xl px-4 py-12 text-sm text-error">Không tìm thấy giao dịch thanh toán.</p>;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = String(seconds % 60).padStart(2, '0');
  const returnedFromVnpay = new URLSearchParams(location.search).get('returned') === '1';

  return <main className="mx-auto max-w-xl px-4 py-8">
    <div className="rounded-xl bg-white p-6 shadow-[var(--shadow-card)]">
      <div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 text-accent" /><div><h1 className="page-title">Thanh toán VNPAY</h1><p className="mt-1 text-sm text-ink-soft">{statusText[payment.status]}</p></div></div>
      <div className="mt-6 rounded-lg bg-paper-emit p-4"><p className="text-sm text-ink-soft">Tổng cần thanh toán</p><p className="tnum mt-1 text-3xl font-extrabold text-accent">{formatVND(payment.amount)}</p>{payment.status === 'PENDING' && <p className="mt-2 text-sm font-semibold text-ink">Mã giữ hàng còn {minutes}:{remainingSeconds}</p>}</div>
      {payment.status === 'PENDING' && <div className="mt-5 rounded-xl border border-line bg-paper-emit p-4"><p className="text-sm font-semibold text-ink">Thanh toán tại cổng VNPAY</p><p className="mt-1.5 text-sm leading-relaxed text-ink-soft">VNPAY hiển thị các phương thức đã hỗ trợ cho merchant, trong đó có quét QR khi kênh này được bật. Đơn hàng chỉ được tạo sau khi máy chủ nhận IPN có chữ ký hợp lệ từ VNPAY.</p>{returnedFromVnpay && <p className="mt-3 rounded-md bg-gold-soft px-3 py-2 text-xs font-medium text-ink">VNPAY đã chuyển bạn về sàn. Hệ thống đang chờ xác nhận thanh toán, vui lòng không thanh toán lại.</p>}</div>}
      <ul className="mt-5 divide-y divide-line border-y border-line">{payment.items.map((item) => <li key={item.id} className="flex justify-between gap-4 py-3 text-sm"><span>{item.productName} × {item.quantity}</span><strong className="tnum">{formatVND(item.price * item.quantity)}</strong></li>)}</ul>
      {payment.status === 'PENDING' && payment.checkoutUrl && <Button wide className="mt-6" loading={refreshCheckout.isPending} onClick={() => refreshCheckout.mutate()}><ExternalLink size={16} /> Mở cổng thanh toán VNPAY</Button>}
      {payment.status === 'PENDING' && <Button variant="ghost" wide className="mt-3" onClick={() => paymentQuery.refetch()}><RefreshCw size={16} /> Kiểm tra lại trạng thái</Button>}
      {payment.status !== 'PENDING' && <Link to="/cart" className="mt-6 block"><Button wide>Quay lại giỏ hàng</Button></Link>}
      {payment.failureReason && <p className="mt-4 text-sm text-error">{payment.failureReason}</p>}
    </div>
  </main>;
}
