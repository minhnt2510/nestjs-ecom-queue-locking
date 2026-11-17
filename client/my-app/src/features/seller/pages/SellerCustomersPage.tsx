import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { Search } from 'lucide-react';
import {
  customersControllerList,
} from '../../../api/hooks';
import type { CustomersControllerListParams } from '../../../api/hooks';
import { Dialog } from '../../../shared/ui/Dialog';
import { Pagination } from '../../../shared/components/Pagination';
import { CustomerProfileCard } from '../components/CustomerProfileCard';
import { formatVND } from '../../../shared/lib/format';

type Segment = NonNullable<CustomersControllerListParams['segment']>;
type Sort = NonNullable<CustomersControllerListParams['sort']>;
const PAGE = 20;

/** GĐ7.1–7.2: khách của shop, nhóm tự động theo số đơn, tổng chi và lần mua gần nhất. */
export function SellerCustomersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-ink">Khách hàng</h1>
        <p className="mt-1 text-sm text-ink-soft">Người đã mua hoặc đang theo dõi shop, chia nhóm tự động theo số đơn, tổng chi và lần mua gần nhất.</p>
      </div>
      <CustomersTab />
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
