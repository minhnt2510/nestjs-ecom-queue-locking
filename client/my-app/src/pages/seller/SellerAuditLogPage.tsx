import { useState } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowRight, X } from 'lucide-react';
import { errorMessage } from '../../auth/AuthContext';
import { useAuditControllerList } from '../../api/hooks';
import type { AuditControllerList200ItemsItem, AuditControllerListAction } from '../../api/hooks';
import { Pagination } from '../../components/Pagination';
import { formatDateTime, formatVND, orderStatusLabel } from '../../lib/format';

type Row = AuditControllerList200ItemsItem;
const PAGE_SIZE = 20;

const ACTION_TABS: { id: AuditControllerListAction | ''; label: string }[] = [
  { id: '', label: 'Tất cả' },
  { id: 'ORDER_STATUS_CHANGED', label: 'Trạng thái đơn' },
  { id: 'STOCK_ADJUSTED', label: 'Điều chỉnh tồn' },
  { id: 'SKU_PRICE_CHANGED', label: 'Đổi giá' },
];

const ACTION_LABEL: Record<string, string> = {
  ORDER_STATUS_CHANGED: 'Đổi trạng thái đơn',
  STOCK_ADJUSTED: 'Điều chỉnh tồn',
  SKU_PRICE_CHANGED: 'Đổi giá SKU',
};

const ACTION_CLASS: Record<string, string> = {
  ORDER_STATUS_CHANGED: 'bg-sky-50 text-sky-700',
  STOCK_ADJUSTED: 'bg-amber-50 text-amber-800',
  SKU_PRICE_CHANGED: 'bg-violet-50 text-violet-700',
};

const ROLE_LABEL: Record<string, string> = {
  SELLER: 'Chủ shop',
  ADMIN: 'Quản trị sàn',
  USER: 'Người mua',
};

function field(v: unknown, key: string): unknown {
  return v && typeof v === 'object' ? (v as Record<string, unknown>)[key] : undefined;
}

/** Hiển thị giá trị trước/sau theo loại hành động. */
function formatChange(action: string, v: unknown): string {
  if (action === 'ORDER_STATUS_CHANGED') {
    const s = field(v, 'status');
    return typeof s === 'string' ? orderStatusLabel(s) : '—';
  }
  if (action === 'STOCK_ADJUSTED') {
    const s = field(v, 'stock');
    return typeof s === 'number' ? String(s) : '—';
  }
  if (action === 'SKU_PRICE_CHANGED') {
    const p = field(v, 'price');
    return typeof p === 'number' ? formatVND(p) : '—';
  }
  return v == null ? '—' : JSON.stringify(v);
}

function entityLink(r: Row): string | null {
  if (r.entityType === 'ORDER') return `/seller/orders/${r.entityId}`;
  if (r.productId) return `/seller/products/${r.productId}/edit`;
  return null;
}

/**
 * Nhật ký thao tác của shop (GĐ1.5): ai đổi trạng thái đơn, chỉnh tồn, đổi giá, lúc nào.
 * Nhật ký chỉ ghi thêm, không sửa/xóa; chỉ chủ shop xem được.
 */
export function SellerAuditLogPage() {
  const [action, setAction] = useState<AuditControllerListAction | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const badRange = !!from && !!to && from > to;

  const listQuery = useAuditControllerList(
    {
      ...(action ? { action } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      page,
      limit: PAGE_SIZE,
    },
    { query: { select: (res) => res.data, placeholderData: keepPreviousData, enabled: !badRange } },
  );
  const rows = listQuery.data?.items ?? [];
  const total = listQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtered = !!action || !!from || !!to;

  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-12">
      <div className="border-b border-line pb-4">
        <h1 className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-ink">
          <span className="inline-block h-5 w-2 rounded-full bg-accent" />
          Nhật ký thao tác
        </h1>
        <p className="mt-1 text-xs text-ink-soft">
          Ghi lại mọi lần đổi trạng thái đơn, điều chỉnh tồn và đổi giá SKU: ai làm, lúc nào, trước và sau. Nhật ký không sửa hay xóa được.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-line bg-stone-50/60 p-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1">
            {ACTION_TABS.map((t) => (
              <button
                key={t.id || 'all'}
                type="button"
                onClick={() => {
                  setAction(t.id);
                  setPage(1);
                }}
                className={clsx(
                  'rounded-xl px-3 py-1.5 text-xs font-semibold transition-all',
                  action === t.id ? 'bg-accent text-white shadow-2xs' : 'text-ink-soft hover:bg-white hover:text-ink',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
            <label className="flex items-center gap-1.5">
              Từ
              <input
                type="date"
                aria-label="Từ ngày"
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-xl border border-line bg-white px-2.5 text-xs text-ink outline-none focus:border-accent"
              />
            </label>
            <label className="flex items-center gap-1.5">
              đến
              <input
                type="date"
                aria-label="Đến ngày"
                value={to}
                onChange={(e) => {
                  setTo(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-xl border border-line bg-white px-2.5 text-xs text-ink outline-none focus:border-accent"
              />
            </label>
            {filtered && (
              <button
                type="button"
                onClick={() => {
                  setAction('');
                  setFrom('');
                  setTo('');
                  setPage(1);
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-ink-soft hover:bg-white hover:text-ink"
              >
                <X size={12} /> Bỏ lọc
              </button>
            )}
          </div>
        </div>

        {badRange ? (
          <p className="p-12 text-center text-xs text-error">Ngày kết thúc phải sau ngày bắt đầu.</p>
        ) : listQuery.isPending ? (
          <p className="p-12 text-center text-xs text-ink-soft">Đang tải nhật ký…</p>
        ) : listQuery.isError ? (
          <p className="p-12 text-center text-xs text-error">{errorMessage(listQuery.error)}</p>
        ) : rows.length === 0 ? (
          <p className="p-12 text-center text-xs text-ink-soft">
            {filtered ? 'Không có thao tác phù hợp bộ lọc.' : 'Chưa có thao tác nào được ghi.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-stone-50/90 text-[11px] font-semibold uppercase tracking-wider text-ink-soft/80">
                <tr>
                  <th className="px-3.5 py-3">Thời gian</th>
                  <th className="px-3.5 py-3">Người thao tác</th>
                  <th className="px-3.5 py-3">Hành động</th>
                  <th className="px-3.5 py-3">Đối tượng</th>
                  <th className="px-3.5 py-3">Thay đổi</th>
                  <th className="px-3.5 py-3">Ghi chú / lý do</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {rows.map((r) => {
                  const link = entityLink(r);
                  return (
                    <tr key={r.id} className="align-top hover:bg-stone-50/60">
                      <td className="tnum whitespace-nowrap px-3.5 py-2.5 text-ink-soft">{formatDateTime(r.createdAt)}</td>
                      <td className="px-3.5 py-2.5">
                        {r.actor ? (
                          <>
                            <p className="font-semibold text-ink">{r.actor.name}</p>
                            <p className="text-[11px] text-ink-soft">
                              {(r.actor.role && ROLE_LABEL[r.actor.role]) ?? r.actor.role ?? ''}
                              {r.actor.role ? ' · ' : ''}
                              {r.actor.email}
                            </p>
                          </>
                        ) : (
                          <span className="text-ink-soft">Hệ thống</span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span className={clsx('inline-block rounded-lg px-2 py-0.5 text-[11px] font-semibold', ACTION_CLASS[r.action] ?? 'bg-stone-100 text-ink-soft')}>
                          {ACTION_LABEL[r.action] ?? r.action}
                        </span>
                      </td>
                      <td className="max-w-[280px] px-3.5 py-2.5">
                        {link ? (
                          <Link to={link} className="font-semibold text-ink hover:text-accent hover:underline">
                            {r.entityLabel}
                          </Link>
                        ) : (
                          <span className="font-semibold text-ink">{r.entityLabel}</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <span className="text-ink-soft">{formatChange(r.action, r.before)}</span>
                        <ArrowRight size={12} className="mx-1.5 inline text-ink-soft/70" />
                        <span className="font-semibold text-ink">{formatChange(r.action, r.after)}</span>
                      </td>
                      <td className="max-w-[260px] px-3.5 py-2.5 text-ink-soft">{r.note || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-line bg-stone-50/50 px-4 py-2.5 text-xs text-ink-soft">{total} thao tác</div>
      </div>

      {totalPages > 1 && <Pagination page={page} totalPages={totalPages} onPage={setPage} />}
    </div>
  );
}
