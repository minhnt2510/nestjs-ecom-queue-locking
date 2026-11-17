import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, Bot, RefreshCw, ShieldAlert } from 'lucide-react';
import { riskApi, useRiskSummary, type RiskRule, type RiskStatus } from '../api/risk';
import { formatDateTime, formatVND } from '../../../shared/lib/format';

const ruleLabel: Record<RiskRule, string> = {
  BUYER_CANCEL: 'Buyer hủy nhiều đơn', SELLER_CANCEL: 'Shop tự hủy nhiều đơn', SELLER_RETURN: 'Tỷ lệ trả cao',
};
const ruleCriteria: Record<RiskRule, string> = {
  BUYER_CANCEL: 'Ít nhất 3 đơn COD do Buyer hủy trên ít nhất 2 ngày, chiếm từ 50% tổng đơn COD của Buyer.',
  SELLER_CANCEL: 'Ít nhất 3 đơn COD do Seller tự hủy, chiếm từ 30% tổng đơn COD của shop. Đơn Admin hủy không tính.',
  SELLER_RETURN: 'Ít nhất 3 đơn COD bị trả, chiếm từ 30% số đơn COD đã giao hoặc bị trả của shop.',
};
const statusLabel: Record<RiskStatus, string> = {
  OPEN: 'Mới', IN_REVIEW: 'Đang rà soát', RESOLVED: 'Đã xử lý', DISMISSED: 'Bỏ qua', EXPIRED: 'Hết hiệu lực',
};

export function AdminRiskPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('status') ?? 'ACTIVE';
  const priority = searchParams.get('priority') ?? '';
  const rule = searchParams.get('rule') ?? '';
  const [page, setPage] = useState(1);
  const caseId = Number(searchParams.get('case'));
  const selected = Number.isSafeInteger(caseId) && caseId > 0 ? caseId : null;
  const [reason, setReason] = useState('');
  const [aiText, setAiText] = useState('');
  const client = useQueryClient();
  const filters = { status: status !== 'ACTIVE' && status !== 'ALL' ? status : undefined, activeOnly: status === 'ACTIVE', priority: priority || undefined, rule: rule || undefined, page };
  const list = useQuery({ queryKey: ['admin-risk-list', filters], queryFn: () => riskApi.list(filters) });
  const summary = useRiskSummary();
  const detail = useQuery({ queryKey: ['admin-risk-detail', selected], queryFn: () => riskApi.detail(selected!), enabled: selected !== null });
  const invalidate = () => {
    void client.invalidateQueries({ queryKey: ['admin-risk-list'] });
    void client.invalidateQueries({ queryKey: ['admin-risk-detail'] });
    void client.invalidateQueries({ queryKey: ['admin-risk-summary'] });
  };
  const scan = useMutation({ mutationFn: riskApi.scan, onSuccess: (result) => { invalidate(); toast.success(`Đã quét ${result.subjects} đối tượng, cập nhật ${result.changed} hồ sơ (${result.expired} hết hiệu lực)`); }, onError: () => toast.error('Không thể quét lại, vui lòng thử sau') });
  const review = useMutation({ mutationFn: (next: RiskStatus) => riskApi.review(selected!, next, reason), onSuccess: () => { invalidate(); setReason(''); toast.success('Đã lưu quyết định rà soát'); }, onError: () => toast.error('Không thể lưu quyết định') });
  const ai = useMutation({ mutationFn: (id: number) => riskApi.aiSummary(id), onSuccess: ({ summary: text }, id) => { if (selected === id) setAiText(text); void client.invalidateQueries({ queryKey: ['admin-risk-detail', id] }); }, onError: () => toast.error('AI chưa khả dụng; bằng chứng theo quy tắc vẫn hiển thị') });
  const selectCase = (id: number) => { const next = new URLSearchParams(searchParams); next.set('case', String(id)); setSearchParams(next); setAiText(''); setReason(''); };
  const change = (name: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value && !(name === 'status' && value === 'ACTIVE')) next.set(name, value); else next.delete(name);
    next.delete('case');
    setSearchParams(next); setPage(1); setAiText(''); setReason('');
  };
  return <div className="space-y-5 pb-6">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="page-title">Trung tâm rủi ro COD</h1><p className="mt-1 text-sm text-ink-soft">Tín hiệu cần Admin rà soát trong 30 ngày gần nhất; không tự kết luận gian lận hoặc tác động đến đơn.</p></div><button className="btn btn--ghost inline-flex items-center gap-2" disabled={scan.isPending} onClick={() => scan.mutate()}><RefreshCw size={16} className={scan.isPending ? 'animate-spin' : ''} />{scan.isPending ? 'Đang quét…' : 'Quét lại 30 ngày'}</button></header>
    <div className="grid gap-3 sm:grid-cols-2"><div className="admin-card p-4"><p className="text-xs font-bold uppercase tracking-wide text-ink-soft">Vụ đang mở / rà soát</p><p className="tnum mt-2 text-3xl font-bold text-ink">{summary.isPending ? '…' : summary.isError ? '—' : summary.data?.open}</p></div><div className="admin-card p-4"><p className="text-xs font-bold uppercase tracking-wide text-ink-soft">Ưu tiên cao</p><p className="tnum mt-2 text-3xl font-bold text-accent">{summary.isPending ? '…' : summary.isError ? '—' : summary.data?.high}</p></div></div>
    {summary.isError && <p className="text-sm text-error">Không tải được số vụ. <button className="underline" onClick={() => summary.refetch()}>Thử lại</button></p>}
    <div className="flex flex-wrap gap-3"><select aria-label="Lọc trạng thái" className="input w-full sm:w-48" value={status} onChange={(e) => change('status', e.target.value)}><option value="ACTIVE">Đang mở / rà soát</option><option value="ALL">Mọi trạng thái</option>{Object.entries(statusLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><select aria-label="Lọc mức ưu tiên" className="input w-full sm:w-44" value={priority} onChange={(e) => change('priority', e.target.value)}><option value="">Mọi ưu tiên</option><option value="HIGH">Cao</option><option value="MEDIUM">Trung bình</option></select><select aria-label="Lọc quy tắc" className="input w-full sm:w-56" value={rule} onChange={(e) => change('rule', e.target.value)}><option value="">Mọi quy tắc</option>{Object.entries(ruleLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(330px,0.85fr)]">
      <section className="admin-card min-w-0 overflow-hidden"><div className="border-b border-line px-5 py-4"><h2 className="font-bold text-ink">{status === 'ACTIVE' ? 'Hàng đợi cảnh báo' : 'Hồ sơ cảnh báo'}</h2><p className="text-xs text-ink-soft">Ưu tiên cao trước · {list.data?.total ?? 0} hồ sơ</p></div>
        {list.isPending ? <State>Đang tải cảnh báo…</State> : list.isError ? <State>Không tải được cảnh báo. <button className="text-accent underline" onClick={() => list.refetch()}>Thử lại</button></State> : list.data?.data.length === 0 ? <State>Chưa có cảnh báo phù hợp. Bạn có thể quét lại dữ liệu COD.</State> : <ul className="divide-y divide-line">{list.data?.data.map((item) => <li key={item.id}><button type="button" onClick={() => selectCase(item.id)} className={`w-full p-4 text-left hover:bg-rose-50/40 ${selected === item.id ? 'bg-rose-50/60' : ''}`}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-semibold text-ink">#{item.id} · {ruleLabel[item.rule]}</p><p className="mt-1 text-xs text-ink-soft">{item.subjectType === 'BUYER' ? 'Buyer' : 'Shop'} #{item.subjectId} · {formatDateTime(item.updatedAt)}</p></div><span className={`badge shrink-0 ${item.priority === 'HIGH' ? 'bg-rose-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>{item.priority === 'HIGH' ? 'Cao' : 'Trung bình'}</span></div><div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-ink-soft"><span>{item.eventCount}/{item.denominator} đơn · {(item.ratio * 100).toFixed(1)}%</span><span>{statusLabel[item.status]}</span></div></button></li>)}</ul>}
        {!!list.data?.total && <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm"><button disabled={page <= 1} onClick={() => setPage(page - 1)} className="disabled:opacity-40">Trang trước</button><span>Trang {page} / {Math.max(1, Math.ceil(list.data.total / list.data.limit))}</span><button disabled={page * list.data.limit >= list.data.total} onClick={() => setPage(page + 1)} className="disabled:opacity-40">Trang sau</button></div>}
      </section>
      <section className="admin-card min-w-0 p-5">{selected === null ? <State>Chọn một hồ sơ để xem bằng chứng và lịch sử rà soát.</State> : detail.isPending ? <State>Đang tải hồ sơ…</State> : detail.isError || !detail.data ? <State>Không tải được hồ sơ. <button className="text-accent underline" onClick={() => detail.refetch()}>Thử lại</button></State> : <RiskDetails item={detail.data} reason={reason} setReason={setReason} review={review} ai={ai} aiText={aiText} />}</section>
    </div>
  </div>;
}

function State({ children }: { children: React.ReactNode }) { return <p className="p-6 text-center text-sm text-ink-soft">{children}</p>; }

function RiskDetails({ item, reason, setReason, review, ai, aiText }: {
  item: Awaited<ReturnType<typeof riskApi.detail>>; reason: string; setReason: (value: string) => void;
  review: { mutate: (next: RiskStatus) => void; isPending: boolean }; ai: { mutate: (id: number) => void; isPending: boolean }; aiText: string;
}) {
  const orders = item.evidence.orderIds ?? [];
  return <div className="space-y-5"><div className="flex items-start gap-2"><ShieldAlert className="mt-0.5 shrink-0 text-accent" size={20} /><div><h2 className="font-bold text-ink">{ruleLabel[item.rule]}</h2><p className="text-sm text-ink-soft">Hồ sơ #{item.id} · {statusLabel[item.status]}</p></div></div><p className="rounded-lg bg-paper-emit p-3 text-xs leading-relaxed text-ink-soft">{ruleCriteria[item.rule]} Ưu tiên cao khi có từ 5 sự kiện hoặc tỷ lệ từ 70%.</p>
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"><AlertTriangle size={14} className="mr-1 inline" /> Chỉ là tín hiệu rà soát. Không mặc định Buyer hoặc Seller có lỗi.</div>
    {item.status === 'EXPIRED' && <p className="rounded-lg border border-line bg-paper-emit p-3 text-xs text-ink-soft">Hồ sơ không còn đạt ngưỡng trong 30 ngày gần nhất. Số liệu và đơn bên dưới là bằng chứng lịch sử tại lần còn đạt ngưỡng, không phải số liệu hiện tại.</p>}
    <dl className="grid grid-cols-2 gap-3 text-sm">
      <div><dt className="text-ink-soft">Đối tượng</dt><dd className="font-semibold text-ink">{item.subject?.shopName || item.subject?.name || `#${item.subjectId}`}</dd></div>
      <div><dt className="text-ink-soft">Quy tắc</dt><dd className="font-semibold text-ink">{ruleLabel[item.rule]}</dd></div>
      <div><dt className="text-ink-soft">Số đơn phù hợp</dt><dd className="tnum font-bold">{item.eventCount}/{item.denominator}</dd></div>
      <div><dt className="text-ink-soft">Tỷ lệ</dt><dd className="tnum font-bold">{(item.ratio * 100).toFixed(1)}%</dd></div>
      {item.rule === 'BUYER_CANCEL' && <div><dt className="text-ink-soft">Số ngày hủy riêng biệt</dt><dd className="tnum font-bold">{item.evidence.distinctDays}</dd></div>}
      <div className="col-span-2"><dt className="text-ink-soft">Giá trị đơn theo snapshot</dt><dd className="tnum font-bold">{formatVND(item.snapshotValue)}</dd></div>
    </dl>
    <div><h3 className="text-sm font-bold">Liên kết kiểm tra</h3><div className="mt-2 flex flex-wrap gap-2"><Link className="btn btn--sm btn--ghost" to={item.subjectType === 'BUYER' ? `/admin/users?q=${item.subjectId}` : `/admin/shops?q=${item.subjectId}`}>{item.subjectType === 'BUYER' ? 'Xem người dùng' : 'Xem shop'}</Link>{orders.map((id) => <Link key={id} className="btn btn--sm btn--ghost" to={`/admin/orders?q=${id}`}>Đơn #{id}</Link>)}</div>{item.eventCount > orders.length && <p className="mt-2 text-xs text-ink-soft">Chỉ hiển thị {orders.length} đơn mới nhất trong bằng chứng; số liệu tính trên toàn bộ đơn phù hợp.</p>}</div>
    <div className="border-t border-line pt-4"><h3 className="text-sm font-bold">Rà soát</h3>{item.status === 'IN_REVIEW' && <textarea className="input mt-3 min-h-20 w-full" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Lý do đóng hoặc bỏ qua (bắt buộc)" />}{item.status === 'OPEN' && <button className="btn btn--primary mt-3" disabled={review.isPending} onClick={() => review.mutate('IN_REVIEW')}>Bắt đầu rà soát</button>}{item.status === 'IN_REVIEW' && <div className="mt-3 flex flex-wrap gap-2"><button className="btn btn--primary" disabled={review.isPending || !reason.trim()} onClick={() => review.mutate('RESOLVED')}>Đã xử lý</button><button className="btn btn--ghost" disabled={review.isPending || !reason.trim()} onClick={() => review.mutate('DISMISSED')}>Bỏ qua</button></div>}</div>
    <div className="border-t border-line pt-4"><button className="btn btn--ghost inline-flex items-center gap-2" disabled={ai.isPending} onClick={() => ai.mutate(item.id)}><Bot size={16} />{ai.isPending ? 'Đang tóm tắt…' : 'Tóm tắt bằng AI'}</button>{aiText && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-paper-emit p-3 text-sm text-ink">{aiText}</p>}</div>
    <div className="border-t border-line pt-4"><h3 className="text-sm font-bold">Lịch sử rà soát</h3><ol className="mt-2 space-y-2">{item.events.map((event) => <li key={event.id} className="border-l-2 border-line pl-3 text-xs"><span className="font-semibold">{event.action}</span> · {formatDateTime(event.createdAt)}{event.actorId && <span> · Admin #{event.actorId}</span>}{event.reason && <p className="mt-1 text-ink-soft">{event.reason}</p>}</li>)}</ol></div>
  </div>;
}
