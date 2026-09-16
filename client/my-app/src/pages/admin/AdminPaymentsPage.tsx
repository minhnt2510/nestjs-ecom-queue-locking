import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { toast } from 'sonner';
import { Button } from '../../components/ui/Button';
import { errorMessage } from '../../auth/AuthContext';
import { formatDateTime, formatVND } from '../../lib/format';

type Payment = { id: number; status: string; amount: number; expiresAt: string; orderId: number | null; failureReason: string | null; user?: { name: string; email: string } };

export function AdminPaymentsPage() {
  const [status, setStatus] = useState('REFUND_REQUIRED');
  const queryClient = useQueryClient();
  const payments = useQuery({ queryKey: ['/manage/payments', status], queryFn: async () => (await axios.get<Payment[]>('/manage/payments', { params: status ? { status } : {} })).data });
  const refund = useMutation({
    mutationFn: (id: number) => axios.patch(`/manage/payments/${id}/refund`, { note: 'Admin đã hoàn tiền thủ công.' }),
    onSuccess: () => { toast.success('Đã đánh dấu hoàn tiền.'); queryClient.invalidateQueries({ queryKey: ['/manage/payments'] }); },
    onError: (err) => toast.error(errorMessage(err)),
  });
  return <div>
    <h1 className="page-title">Thanh toán VietQR</h1>
    <p className="mt-1 text-sm text-ink-soft">Đối soát các giao dịch bất thường và xác nhận hoàn tiền thủ công sau khi đã chuyển khoản thực tế.</p>
    <div className="mt-4 flex flex-wrap gap-2">{['REFUND_REQUIRED', 'PAID', 'EXPIRED', 'REFUNDED'].map((value) => <button key={value} type="button" onClick={() => setStatus(value)} className={status === value ? 'rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-white' : 'rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-ink-soft'}>{value === 'REFUND_REQUIRED' ? 'Chờ hoàn tiền' : value}</button>)}</div>
    <div className="mt-4 space-y-3">{payments.isPending ? <p className="rounded-lg bg-white p-8 text-sm text-ink-soft">Đang tải…</p> : (payments.data ?? []).length === 0 ? <p className="rounded-lg bg-white p-8 text-sm text-ink-soft">Không có giao dịch phù hợp.</p> : (payments.data ?? []).map((payment) => <article key={payment.id} className="rounded-lg bg-white p-4 shadow-[var(--shadow-card)]"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="tnum font-bold text-ink">#{payment.id} · {formatVND(payment.amount)}</p><p className="mt-1 text-xs text-ink-soft">{payment.user?.name ?? 'Khách hàng'} · {formatDateTime(payment.expiresAt)}</p>{payment.failureReason && <p className="mt-2 text-sm text-error">{payment.failureReason}</p>}</div>{payment.status === 'REFUND_REQUIRED' && <Button className="btn--sm" loading={refund.isPending} onClick={() => refund.mutate(payment.id)}>Đã hoàn tiền</Button>}</div></article>)}</div>
  </div>;
}
