import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { errorMessage } from '../../auth/lib/AuthContext';
import { customersControllerProfile } from '../../../api/hooks';
import { formatVND } from '../../../shared/lib/format';

const STATUS: Record<string, string> = {
  PENDING_CONFIRMATION: 'Chờ xác nhận',
  PENDING_PICKUP: 'Chờ lấy hàng',
  PENDING_DELIVERY: 'Đang giao',
  DELIVERED: 'Đã giao',
  DELIVERY_FAILED: 'Giao thất bại',
  RETURNED: 'Trả hàng',
  CANCELLED: 'Đã hủy',
};

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('vi-VN') : '—');

/** GĐ7.4: hồ sơ khách của shop (dùng ở trang Khách hàng và khung chat). */
export function CustomerProfileCard({ userId, compact = false }: { userId: number; compact?: boolean }) {
  const q = useQuery({
    queryKey: ['/seller/customers', userId],
    queryFn: () => customersControllerProfile(userId).then((r) => r.data),
    retry: false,
  });
  if (q.isPending) return <p className="text-sm text-ink-soft">Đang tải hồ sơ khách…</p>;
  if (q.isError) return <p className="text-sm text-ink-soft">{errorMessage(q.error)}</p>;
  const c = q.data;
  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-paper-emit font-semibold text-ink">
          {c.avatar ? <img src={c.avatar} alt="" className="h-full w-full object-cover" /> : c.name.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="truncate font-semibold text-ink">{c.name}</div>
          <div className="truncate text-xs text-ink-soft">{c.email}</div>
        </div>
      </div>
      <div className="flex flex-wrap gap-1">
        {c.segments.map((s) => (
          <span key={s.key} className="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">
            {s.label}
          </span>
        ))}
        {!c.segments.length && <span className="text-xs text-ink-soft">Chưa thuộc nhóm nào</span>}
      </div>
      <dl className={clsx('grid gap-x-3 gap-y-1 text-xs', compact ? 'grid-cols-2' : 'grid-cols-4')}>
        <dt className="text-ink-soft">Số đơn</dt>
        <dd className="font-medium text-ink">{c.orders}</dd>
        <dt className="text-ink-soft">Tổng chi</dt>
        <dd className="font-medium text-ink">{formatVND(c.spent)}</dd>
        <dt className="text-ink-soft">Mua lần đầu</dt>
        <dd className="text-ink">{date(c.firstOrderAt)}</dd>
        <dt className="text-ink-soft">Lần gần nhất</dt>
        <dd className="text-ink">{date(c.lastOrderAt)}</dd>
        <dt className="text-ink-soft">Đơn hủy / trả</dt>
        <dd className="text-ink">
          {c.cancelledOrders} / {c.returnedOrders}
        </dd>
        <dt className="text-ink-soft">Theo dõi shop</dt>
        <dd className="text-ink">{c.following ? 'Có' : 'Không'}</dd>
      </dl>
      {c.recentOrders.length > 0 && (
        <div>
          <div className="mb-1 text-xs font-medium text-ink-soft">Đơn gần đây</div>
          <ul className="divide-y divide-paper-emit rounded-lg border border-paper-emit">
            {c.recentOrders.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs">
                <Link to={`/seller/orders/${o.id}`} className="font-medium text-accent hover:underline">
                  #{o.id}
                </Link>
                <span className="text-ink-soft">{STATUS[o.status] ?? o.status}</span>
                <span className="text-ink">{formatVND(o.totalAmount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
