import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { Search, Send } from 'lucide-react';
import { errorMessage } from '../../auth/AuthContext';
import {
  customersControllerBroadcasts,
  customersControllerCreateBroadcast,
  customersControllerList,
  promotionControllerFindAll,
} from '../../api/hooks';
import type { CustomersControllerCreateBroadcastBody, CustomersControllerListParams } from '../../api/hooks';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Pagination } from '../../components/Pagination';
import { CustomerProfileCard } from '../../components/seller/CustomerProfileCard';
import { formatVND } from '../../lib/format';

type Segment = NonNullable<CustomersControllerListParams['segment']>;
type Sort = NonNullable<CustomersControllerListParams['sort']>;
const PAGE = 20;

const BROADCAST_STATUS: Record<string, string> = { QUEUED: 'Đang chờ', SENDING: 'Đang gửi', DONE: 'Đã gửi', FAILED: 'Lỗi' };

/** GĐ7.1–7.3: khách của shop, nhóm tự động, gửi thông báo/voucher theo nhóm. */
export function SellerCustomersPage() {
  const [tab, setTab] = useState<'customers' | 'broadcasts'>('customers');
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-ink">Khách hàng</h1>
        <p className="mt-1 text-sm text-ink-soft">Người đã mua hoặc đang theo dõi shop, chia nhóm tự động theo số đơn, tổng chi và lần mua gần nhất.</p>
      </div>
      <div className="flex gap-2 border-b border-paper-emit">
        {(
          [
            ['customers', 'Danh sách khách'],
            ['broadcasts', 'Gửi tin theo nhóm'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={clsx('px-4 py-2 text-sm font-medium', tab === k ? 'border-b-2 border-accent text-accent' : 'text-ink-soft hover:text-ink')}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'customers' ? <CustomersTab /> : <BroadcastsTab />}
    </div>
  );
}

function CustomersTab() {
  const [segment, setSegment] = useState<Segment | undefined>();
  const [sort, setSort] = useState<Sort>('spent');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [profile, setProfile] = useState<number | null>(null);
  const list = useQuery({
    queryKey: ['/seller/customers', { segment, sort, q, page }],
    queryFn: () => customersControllerList({ segment, sort, q: q || undefined, page, limit: PAGE }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
  const data = list.data;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => {
            setSegment(undefined);
            setPage(1);
          }}
          className={clsx('rounded-full px-3 py-1 text-sm', !segment ? 'bg-accent text-white' : 'bg-white text-ink shadow-sm hover:bg-paper-emit')}
        >
          Tất cả
        </button>
        {data?.segments.map((s) => (
          <button
            key={s.key}
            onClick={() => {
              setSegment(s.key);
              setPage(1);
            }}
            className={clsx('rounded-full px-3 py-1 text-sm', segment === s.key ? 'bg-accent text-white' : 'bg-white text-ink shadow-sm hover:bg-paper-emit')}
          >
            {s.label} <span className="opacity-70">({s.count})</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input
            className="input w-full pl-8"
            placeholder="Tìm tên, email"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <select className="input" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="spent">Tổng chi cao nhất</option>
          <option value="orders">Nhiều đơn nhất</option>
          <option value="lastOrder">Mua gần đây nhất</option>
        </select>
      </div>
      <div className="overflow-x-auto rounded-xl bg-white shadow-[var(--shadow-card)]">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-paper-emit text-left text-ink-soft">
            <tr>
              <th className="px-4 py-3 font-medium">Khách</th>
              <th className="px-4 py-3 text-right font-medium">Số đơn</th>
              <th className="px-4 py-3 text-right font-medium">Tổng chi</th>
              <th className="px-4 py-3 font-medium">Mua gần nhất</th>
              <th className="px-4 py-3 font-medium">Nhóm</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-paper-emit">
            {data?.items.map((c) => (
              <tr key={c.userId} className="cursor-pointer hover:bg-paper-emit/50" onClick={() => setProfile(c.userId)}>
                <td className="px-4 py-3">
                  <div className="font-medium text-ink">{c.name}</div>
                  <div className="text-xs text-ink-soft">{c.email}</div>
                </td>
                <td className="px-4 py-3 text-right text-ink">{c.orders}</td>
                <td className="px-4 py-3 text-right text-ink">{formatVND(c.spent)}</td>
                <td className="px-4 py-3 text-ink-soft">{c.lastOrderAt ? new Date(c.lastOrderAt).toLocaleDateString('vi-VN') : '—'}</td>
                <td className="px-4 py-3 text-xs text-ink-soft">
                  {c.segments
                    .filter((s) => s !== 'BUYERS' && s !== 'FOLLOWERS')
                    .map((s) => data.segments.find((x) => x.key === s)?.label ?? s)
                    .join(', ') || (c.following ? 'Người theo dõi' : 'Đã mua hàng')}
                </td>
              </tr>
            ))}
            {data && !data.items.length && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-ink-soft">
                  Không có khách nào.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {data && data.total > PAGE && <Pagination page={page} totalPages={Math.ceil(data.total / PAGE)} onPage={setPage} />}
      {profile && (
        <Dialog open onClose={() => setProfile(null)} title="Hồ sơ khách">
          <CustomerProfileCard userId={profile} />
        </Dialog>
      )}
    </div>
  );
}

function BroadcastsTab() {
  const queryClient = useQueryClient();
  const segments = useQuery({ queryKey: ['/seller/customers', 'segments'], queryFn: () => customersControllerList({ page: 1, limit: 1 }).then((r) => r.data.segments) });
  const history = useQuery({ queryKey: ['/seller/broadcasts'], queryFn: () => customersControllerBroadcasts().then((r) => r.data), refetchInterval: 5000 });
  const vouchers = useQuery({
    queryKey: ['/promotions', 'vouchers'],
    queryFn: () => promotionControllerFindAll().then((r) => r.data.filter((p) => p.type === 'VOUCHER' && p.isActive && p.code)),
  });
  const [form, setForm] = useState<CustomersControllerCreateBroadcastBody>({ segment: 'BUYERS', kind: 'NOTICE', title: '', message: '' });
  const set = (patch: Partial<CustomersControllerCreateBroadcastBody>) => setForm((f) => ({ ...f, ...patch }));
  const send = useMutation({
    mutationFn: () => customersControllerCreateBroadcast({ ...form, promotionId: form.kind === 'VOUCHER' ? form.promotionId : undefined }),
    onSuccess: () => {
      toast.success('Đã đưa vào hàng đợi gửi');
      setForm((f) => ({ ...f, title: '', message: '' }));
      void queryClient.invalidateQueries({ queryKey: ['/seller/broadcasts'] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const count = segments.data?.find((s) => s.key === form.segment)?.count ?? 0;
  const ready = form.title.trim().length >= 3 && form.message.trim().length >= 5 && (form.kind === 'NOTICE' || !!form.promotionId) && count > 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
      <section className="space-y-3 rounded-xl bg-white p-5 shadow-[var(--shadow-card)]">
        <h2 className="font-semibold text-ink">Soạn tin</h2>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Nhóm khách</span>
          <select className="input w-full" value={form.segment} onChange={(e) => set({ segment: e.target.value as Segment })}>
            {segments.data?.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label} ({s.count})
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-4 text-sm">
          {(
            [
              ['NOTICE', 'Thông báo'],
              ['VOUCHER', 'Tặng voucher'],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="flex items-center gap-2">
              <input type="radio" checked={form.kind === k} onChange={() => set({ kind: k })} /> {label}
            </label>
          ))}
        </div>
        {form.kind === 'VOUCHER' && (
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Voucher</span>
            <select className="input w-full" value={form.promotionId ?? ''} onChange={(e) => set({ promotionId: Number(e.target.value) || undefined })}>
              <option value="">-- Chọn voucher đang chạy --</option>
              {vouchers.data?.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.code} · {v.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Tiêu đề</span>
          <input className="input w-full" maxLength={120} value={form.title} onChange={(e) => set({ title: e.target.value })} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Nội dung</span>
          <textarea className="input w-full" rows={4} maxLength={500} value={form.message} onChange={(e) => set({ message: e.target.value })} />
        </label>
        <p className="text-xs text-ink-soft">
          Gửi qua hàng đợi nền. Mỗi khách nhận tối đa 1 tin của shop trong 72 giờ (khách vừa nhận sẽ được bỏ qua); mỗi shop gửi tối đa 3 lượt/24 giờ.
        </p>
        <div className="flex justify-end">
          <Button className="btn--sm flex items-center gap-1" disabled={!ready} loading={send.isPending} onClick={() => send.mutate()}>
            <Send size={14} /> Gửi cho {count} khách
          </Button>
        </div>
      </section>
      <section className="space-y-3">
        <h2 className="font-semibold text-ink">Lịch sử gửi</h2>
        <div className="overflow-x-auto rounded-xl bg-white shadow-[var(--shadow-card)]">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-paper-emit text-left text-ink-soft">
              <tr>
                <th className="px-4 py-3 font-medium">Tin</th>
                <th className="px-4 py-3 font-medium">Nhóm</th>
                <th className="px-4 py-3 text-right font-medium">Đã gửi / bỏ qua</th>
                <th className="px-4 py-3 font-medium">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-emit">
              {history.data?.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink">{b.title}</div>
                    <div className="text-xs text-ink-soft">
                      {b.kind === 'VOUCHER' ? 'Voucher · ' : ''}
                      {new Date(b.createdAt).toLocaleString('vi-VN')}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{segments.data?.find((s) => s.key === b.segment)?.label ?? b.segment}</td>
                  <td className="px-4 py-3 text-right text-ink">
                    {b.sentCount} / {b.skippedCount}
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{BROADCAST_STATUS[b.status] ?? b.status}</td>
                </tr>
              ))}
              {history.data && !history.data.length && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-ink-soft">
                    Chưa gửi lượt nào.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
