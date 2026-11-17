import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { AlertTriangle, History, PackagePlus, Search, SlidersHorizontal, X } from 'lucide-react';
import { errorMessage } from '../../auth/lib/AuthContext';
import {
  inventoryControllerAdjust,
  useInventoryControllerHistory,
  useInventoryControllerList,
} from '../../../api/hooks';
import type {
  InventoryControllerAdjustBodyMode,
  InventoryControllerHistory200ItemsItemType,
  InventoryControllerList200ItemsItem,
} from '../../../api/hooks';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { Pagination } from '../../../shared/components/Pagination';
import { ProductImage } from '../../../shared/components/ProductImage';
import { formatDateTime, formatVND } from '../../../shared/lib/format';

type Row = InventoryControllerList200ItemsItem;
const PAGE_SIZE = 20;

const MOVEMENT_LABEL: Record<InventoryControllerHistory200ItemsItemType, string> = {
  INITIAL: 'Tồn ban đầu',
  IMPORT: 'Nhập kho',
  ADJUST: 'Điều chỉnh',
  SALE: 'Bán (COD)',
  RESERVE: 'Giữ cho thanh toán',
  RELEASE: 'Nhả hàng giữ',
  CANCEL_RESTOCK: 'Hoàn kho do hủy',
  RETURN_RESTOCK: 'Hoàn kho do trả',
};

const REFERENCE_LABEL: Record<string, string> = {
  ORDER: 'Đơn',
  PAYMENT_INTENT: 'Thanh toán',
  PRODUCT: 'Form sản phẩm',
  SKU: 'SKU',
  MANUAL: 'Thủ công',
};

function firstImage(images: unknown): string | null {
  return Array.isArray(images) && typeof images[0] === 'string' ? images[0] : null;
}

/** Màn Kho (GĐ1.9): tồn có thể bán, đang giữ, tồn thực; điều chỉnh có lý do; lịch sử theo SKU. */
export function SellerInventoryPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [adjusting, setAdjusting] = useState<Row | null>(null);
  const [historyOf, setHistoryOf] = useState<Row | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [search]);

  const listQuery = useInventoryControllerList(
    {
      ...(q ? { q } : {}),
      ...(lowOnly ? { lowOnly: 'true' as const } : {}),
      page,
      limit: PAGE_SIZE,
    },
    { query: { select: (res) => res.data, placeholderData: keepPreviousData } },
  );
  const rows = listQuery.data?.items ?? [];
  const total = listQuery.data?.total ?? 0;
  const lowCount = listQuery.data?.lowCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['/seller/inventory'] });
    queryClient.invalidateQueries({ queryKey: ['/manage/products'] });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-12">
      <div className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-ink">
            <span className="inline-block h-5 w-2 rounded-full bg-accent" />
            Kho hàng
          </h1>
          <p className="mt-1 text-xs text-ink-soft">
            Mọi thay đổi tồn đều được ghi vào sổ kho: bán, giữ cho thanh toán, hoàn kho, nhập và điều chỉnh.
          </p>
        </div>
        {lowCount > 0 && (
          <button
            type="button"
            onClick={() => {
              setLowOnly(true);
              setPage(1);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800"
          >
            <AlertTriangle size={14} /> {lowCount} SKU sắp hết hoặc đã hết
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-line bg-stone-50/60 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1">
            {[
              { id: false, label: 'Tất cả SKU' },
              { id: true, label: `Sắp hết (${lowCount})` },
            ].map((t) => (
              <button
                key={String(t.id)}
                type="button"
                onClick={() => {
                  setLowOnly(t.id);
                  setPage(1);
                }}
                className={clsx(
                  'rounded-xl px-3 py-1.5 text-xs font-semibold transition-all',
                  lowOnly === t.id ? 'bg-accent text-white shadow-2xs' : 'text-ink-soft hover:bg-white hover:text-ink',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="relative min-w-0 sm:w-72">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tên sản phẩm, phân loại, mã SKU, mã vạch…"
              className="h-8 w-full rounded-xl border border-line bg-white py-1.5 pl-9 pr-8 text-xs text-ink outline-none focus:border-accent"
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-soft">
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {listQuery.isPending ? (
          <p className="p-12 text-center text-xs text-ink-soft">Đang tải kho hàng…</p>
        ) : listQuery.isError ? (
          <p className="p-12 text-center text-xs text-error">{errorMessage(listQuery.error)}</p>
        ) : rows.length === 0 ? (
          <p className="p-12 text-center text-xs text-ink-soft">
            {q || lowOnly ? 'Không có SKU phù hợp.' : 'Shop chưa có SKU nào.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-stone-50/90 text-[11px] font-semibold uppercase tracking-wider text-ink-soft/80">
                <tr>
                  <th className="px-3.5 py-3">Sản phẩm / phân loại</th>
                  <th className="px-3.5 py-3">Mã SKU</th>
                  <th className="px-3.5 py-3 text-right">Có thể bán</th>
                  <th className="px-3.5 py-3 text-right">Đang giữ</th>
                  <th className="px-3.5 py-3 text-right">Tồn thực</th>
                  <th className="px-3.5 py-3 text-right">Ngưỡng</th>
                  <th className="px-3.5 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {rows.map((r) => (
                  <tr key={r.skuId} className="hover:bg-stone-50/60">
                    <td className="px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <ProductImage src={firstImage(r.images)} alt={r.productName} className="h-9 w-9 rounded-lg object-cover" />
                        <div className="min-w-0">
                          <p className="max-w-[260px] truncate font-semibold text-ink" title={r.productName}>{r.productName || `Sản phẩm #${r.productId}`}</p>
                          <p className="text-[11px] text-ink-soft">{r.value} · {formatVND(r.price)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[11px] text-ink-soft">{r.sellerSku ?? '—'}</td>
                    <td className="px-3.5 py-2.5 text-right">
                      <span className={clsx('tnum font-bold', r.available === 0 ? 'text-rose-600' : r.low ? 'text-amber-700' : 'text-ink')}>
                        {r.available}
                      </span>
                    </td>
                    <td className="tnum px-3.5 py-2.5 text-right text-ink-soft">{r.reserved}</td>
                    <td className="tnum px-3.5 py-2.5 text-right text-ink">{r.onHand}</td>
                    <td className="tnum px-3.5 py-2.5 text-right text-ink-soft">{r.lowStockThreshold}</td>
                    <td className="px-3.5 py-2.5 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setAdjusting(r)}
                          className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 text-xs font-semibold text-white hover:bg-accent-strong"
                        >
                          <SlidersHorizontal size={12} /> Điều chỉnh
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistoryOf(r)}
                          className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-semibold text-ink-soft hover:bg-stone-100"
                        >
                          <History size={12} /> Lịch sử
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-line bg-stone-50/50 px-4 py-2.5 text-xs text-ink-soft">
          {total} SKU · "Đang giữ" là hàng khách đã đặt qua VNPAY nhưng chưa thanh toán xong, sẽ tự nhả khi giao dịch hết hạn.
        </div>
      </div>

      {totalPages > 1 && <Pagination page={page} totalPages={totalPages} onPage={setPage} />}

      {adjusting && (
        <AdjustDialog
          row={adjusting}
          onClose={() => setAdjusting(null)}
          onDone={() => {
            setAdjusting(null);
            refresh();
          }}
        />
      )}
      {historyOf && <HistoryDialog row={historyOf} onClose={() => setHistoryOf(null)} />}
    </div>
  );
}

function AdjustDialog({ row, onClose, onDone }: { row: Row; onClose: () => void; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<InventoryControllerAdjustBodyMode>('DELTA');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const n = Number(quantity);
  const valid =
    quantity.trim() !== '' &&
    Number.isInteger(n) &&
    (mode === 'SET' ? n >= 0 && n !== row.available : n !== 0 && row.available + n >= 0) &&
    reason.trim().length >= 3;
  const after = mode === 'SET' ? n : row.available + n;

  const mutation = useMutation({
    mutationFn: () =>
      inventoryControllerAdjust(row.skuId, {
        mode,
        quantity: n,
        expectedStock: row.available,
        reason: reason.trim(),
      }),
    onSuccess: ({ data }) => {
      toast.success(`Đã cập nhật tồn: ${data.stock}`);
      onDone();
    },
    onError: (err) => {
      // 409: tồn vừa đổi (có đơn mới) → tải lại để seller thấy số mới.
      queryClient.invalidateQueries({ queryKey: ['/seller/inventory'] });
      toast.error(errorMessage(err));
    },
  });

  return (
    <Dialog open title={`Điều chỉnh tồn · ${row.value}`} onClose={onClose}>
      <p className="mt-3 text-sm text-ink-soft">
        {row.productName} · có thể bán <b className="tnum text-ink">{row.available}</b>
      </p>
      <div className="mt-4 flex gap-1">
        {([
          ['DELTA', 'Nhập / xuất thêm'],
          ['SET', 'Đặt lại theo kiểm kê'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setMode(id)}
            className={clsx('rounded-lg px-3 py-1.5 text-xs font-semibold', mode === id ? 'bg-accent text-white' : 'border border-line text-ink-soft')}
          >
            {label}
          </button>
        ))}
      </div>
      <label className="mt-4 block">
        <span className="label-caps">{mode === 'SET' ? 'Tồn sau kiểm kê' : 'Số lượng (+ nhập, − xuất)'}</span>
        <input className="input tnum" type="number" value={quantity} onChange={(e) => setQuantity(e.target.value)} autoFocus />
      </label>
      <label className="mt-3 block">
        <span className="label-caps">Lý do (bắt buộc)</span>
        <input
          className="input"
          value={reason}
          maxLength={300}
          onChange={(e) => setReason(e.target.value)}
          placeholder="VD: Nhập lô hàng 14/10, kiểm kê cuối tháng, hàng lỗi…"
        />
      </label>
      {quantity.trim() !== '' && Number.isInteger(n) && (
        <p className={clsx('mt-3 text-xs', after < 0 ? 'text-error' : 'text-ink-soft')}>
          Tồn sau thay đổi: <b className="tnum">{after}</b>
        </p>
      )}
      <div className="mt-6 flex gap-3">
        <Button variant="ghost" wide onClick={onClose}>Quay lại</Button>
        <Button wide disabled={!valid} loading={mutation.isPending} onClick={() => mutation.mutate()}>
          <PackagePlus size={15} /> Lưu
        </Button>
      </div>
    </Dialog>
  );
}

function HistoryDialog({ row, onClose }: { row: Row; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const query = useInventoryControllerHistory(
    row.skuId,
    { page, limit: 10 },
    { query: { select: (res) => res.data, placeholderData: keepPreviousData } },
  );
  const items = query.data?.items ?? [];
  const totalPages = Math.max(1, Math.ceil((query.data?.total ?? 0) / 10));
  return (
    <Dialog open title={`Lịch sử kho · ${row.value}`} onClose={onClose}>
      <p className="mt-2 text-xs text-ink-soft">{row.productName}</p>
      {query.isPending ? (
        <p className="mt-4 text-sm text-ink-soft">Đang tải…</p>
      ) : items.length === 0 ? (
        <p className="mt-4 text-sm text-ink-soft">Chưa có biến động.</p>
      ) : (
        <ul className="mt-4 max-h-80 divide-y divide-line overflow-y-auto text-xs">
          {items.map((m) => (
            <li key={m.id} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="font-semibold text-ink">{MOVEMENT_LABEL[m.type] ?? m.type}</p>
                <p className="text-ink-soft">
                  {formatDateTime(m.createdAt)}
                  {m.referenceType && ` · ${REFERENCE_LABEL[m.referenceType] ?? m.referenceType}${m.referenceId ? ` #${m.referenceId}` : ''}`}
                </p>
                {m.reason && <p className="mt-0.5 truncate text-ink-soft" title={m.reason}>{m.reason}</p>}
              </div>
              <div className="shrink-0 text-right">
                <p className={clsx('tnum font-bold', m.quantity > 0 ? 'text-emerald-700' : m.quantity < 0 ? 'text-rose-600' : 'text-ink-soft')}>
                  {m.quantity > 0 ? '+' : ''}{m.quantity}
                </p>
                <p className="tnum text-ink-soft">còn {m.stockAfter}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {totalPages > 1 && (
        <div className="mt-3 flex items-center justify-between text-xs text-ink-soft">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn btn--ghost btn--sm">Trước</button>
          <span>Trang {page}/{totalPages}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="btn btn--ghost btn--sm">Sau</button>
        </div>
      )}
    </Dialog>
  );
}
