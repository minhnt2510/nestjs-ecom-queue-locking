import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { errorMessage } from '@/features/auth/context/AuthContext';
import {
  catalogControllerApply,
  catalogControllerPreview,
  catalogControllerSkus
} from '@/api/hooks';
import type {
  CatalogControllerPreview200
} from '@/api/hooks';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Pagination } from '@/components/common/Pagination';
import { formatVND } from '@/utils/format';
import { SearchBox } from '@/features/seller/components/products/catalog/SearchBox';
import { type SkuRow, type Edit, type EditField, FIELD_LABEL, PAGE } from '@/features/seller/components/products/catalog/catalogConfig';

/** GĐ5.3: sửa trực tiếp trên lưới, xem trước thay đổi rồi áp một lần (lỗi một dòng thì không ghi dòng nào). */
export /** GĐ5.3: sửa trực tiếp trên lưới, xem trước thay đổi rồi áp một lần (lỗi một dòng thì không ghi dòng nào). */
function QuickEditGrid() {
  const queryClient = useQueryClient();
  const [q, setQ] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [edits, setEdits] = useState<Record<number, Edit>>({});
  const [preview, setPreview] = useState<CatalogControllerPreview200 | null>(null);
  const [reason, setReason] = useState('');

  const skusQuery = useQuery({
    queryKey: ['/seller/catalog/skus', q, lowOnly, page],
    queryFn: () => catalogControllerSkus({ q: q || undefined, lowOnly: lowOnly ? 'true' : undefined, page, limit: PAGE }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
  const rows = useMemo(() => skusQuery.data?.items ?? [], [skusQuery.data]);
  const byId = useMemo(() => new Map(rows.map((r) => [r.skuId, r])), [rows]);

  // Giữ các dòng đã sửa kể cả khi đổi trang; mỗi dòng nhớ tồn đang thấy lúc bắt đầu sửa.
  const [seenStock, setSeenStock] = useState<Record<number, number>>({});
  const setField = (row: SkuRow, field: EditField, raw: string) => {
    const value =
      raw.trim() === '' ? undefined : Number(raw);
    setEdits((prev) => {
      const next = { ...prev, [row.skuId]: { ...prev[row.skuId], [field]: value } };
      const e = next[row.skuId];
      const same = (Object.keys(e) as EditField[]).every((k) => e[k] === undefined || e[k] === (row as Record<string, unknown>)[k]);
      if (same) delete next[row.skuId];
      return next;
    });
    if (field === 'stock' && seenStock[row.skuId] === undefined) setSeenStock((s) => ({ ...s, [row.skuId]: row.stock }));
  };
  const valueOf = (row: SkuRow, field: EditField) => {
    const e = edits[row.skuId];
    const v = e && field in e ? e[field] : (row as Record<string, unknown>)[field];
    return v === null || v === undefined ? '' : String(v);
  };
  const changes = Object.entries(edits).map(([id, e]) => {
    const skuId = Number(id);
    return { skuId, ...e, ...(e.stock !== undefined ? { expectedStock: seenStock[skuId] ?? byId.get(skuId)?.stock } : {}) };
  });

  const previewMut = useMutation({
    mutationFn: () => catalogControllerPreview({ changes }).then((r) => r.data),
    onSuccess: (data) => setPreview(data),
    onError: (err) => toast.error(errorMessage(err)),
  });
  const applyMut = useMutation({
    mutationFn: () => catalogControllerApply({ changes, ...(reason.trim() ? { reason: reason.trim() } : {}) }).then((r) => r.data),
    onSuccess: (data) => {
      toast.success(`Đã cập nhật ${data.applied} SKU`);
      setEdits({});
      setSeenStock({});
      setPreview(null);
      setReason('');
      queryClient.invalidateQueries({ queryKey: ['/seller/catalog/skus'] });
      queryClient.invalidateQueries({ queryKey: ['/seller/catalog/products'] });
    },
    onError: (err) => {
      toast.error(errorMessage(err));
      previewMut.mutate();
    },
  });

  const dirty = changes.length;
  const inputCls = (row: SkuRow, field: EditField) =>
    clsx(
      'h-7 w-full rounded-lg border px-2 text-xs tabular-nums outline-none focus:border-accent',
      'text-right',
      edits[row.skuId] && field in edits[row.skuId] ? 'border-amber-400 bg-amber-50' : 'border-line bg-white',
    );

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-xs">
      <div className="flex flex-col gap-3 border-b border-line bg-stone-50/60 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Tìm tên, phân loại, mã SKU…" />
          <label className="flex items-center gap-1.5 text-xs text-ink-soft">
            <input type="checkbox" checked={lowOnly} onChange={(e) => { setLowOnly(e.target.checked); setPage(1); }} />
            Chỉ SKU sắp hết
          </label>
        </div>
        <div className="flex items-center gap-2">
          {dirty > 0 && (
            <button type="button" className="text-xs text-ink-soft hover:text-ink" onClick={() => { setEdits({}); setSeenStock({}); }}>
              Bỏ sửa
            </button>
          )}
          <Button disabled={!dirty} loading={previewMut.isPending} onClick={() => previewMut.mutate()}>
            Xem trước {dirty > 0 ? `(${dirty} SKU)` : ''}
          </Button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-line bg-stone-50/90 text-[11px] font-semibold uppercase tracking-wider text-ink-soft/80">
            <tr>
              <th className="px-3 py-2.5">Sản phẩm / phân loại</th>
              <th className="w-32 px-3 py-2.5 text-right">Giá</th>
              <th className="w-24 px-3 py-2.5 text-right">Tồn</th>
              <th className="w-36 px-3 py-2.5 text-right">Gợi ý nhập</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {rows.map((row) => {
              const low = row.stock <= 5;
              return (
                <tr key={row.skuId} className={clsx(edits[row.skuId] && 'bg-amber-50/30')}>
                  <td className="px-3 py-2">
                    <Link to={`/seller/products/${row.productId}/edit`} className="font-semibold text-ink hover:underline">
                      {row.productName}
                    </Link>
                    <p className="text-[11px] text-ink-soft">
                      {row.value} · #{row.skuId}
                      {!row.isPublic && ' · đang ẩn'}
                      {low && <span className="ml-1 font-semibold text-rose-700">· sắp hết</span>}
                    </p>
                  </td>
                  {(['price', 'stock'] as const).map((f) => (
                    <td key={f} className="px-3 py-2">
                      <input
                        className={inputCls(row, f)}
                        inputMode="numeric"
                        value={valueOf(row, f)}
                        onChange={(e) => setField(row, f, e.target.value.replace(/[^\d]/g, ''))}
                      />
                    </td>
                  ))}
                  <td className="px-3 py-2 text-right text-[11px] text-ink-soft" title={`Bán 30 ngày: ${row.sold30}`}>
                    {row.suggestReorder > 0 ? (
                      <>
                        <b className="text-ink">+{row.suggestReorder}</b>
                        <p>{row.daysLeft === 0 ? 'đã hết' : `còn ~${row.daysLeft} ngày bán`}</p>
                      </>
                    ) : row.sold30 > 0 ? (
                      'đủ hàng'
                    ) : (
                      'chưa bán'
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows.length && <p className="p-10 text-center text-xs text-ink-soft">{skusQuery.isPending ? 'Đang tải…' : 'Không có SKU phù hợp'}</p>}
      </div>
      <div className="flex items-center justify-between border-t border-line bg-stone-50/50 px-4 py-2.5 text-xs text-ink-soft">
        <span>{skusQuery.data?.total ?? 0} SKU · ô vàng là ô đã sửa, chưa lưu</span>
        {(skusQuery.data?.total ?? 0) > PAGE && (
          <Pagination page={page} totalPages={Math.ceil((skusQuery.data?.total ?? 0) / PAGE)} onPage={setPage} />
        )}
      </div>

      {preview && (
        <Dialog open title={`Xem trước: ${preview.changedSkus} SKU thay đổi`} onClose={() => setPreview(null)}>
          {!preview.valid && <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">Còn dòng lỗi. Sửa các dòng đỏ rồi xem trước lại; chưa ghi gì.</p>}
          <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto text-sm">
            {preview.rows
              .filter((r) => r.diff.length || !r.ok)
              .map((r) => {
                const row = byId.get(r.skuId);
                return (
                  <li key={r.skuId} className={clsx('rounded-lg px-3 py-2', r.ok ? 'bg-stone-50' : 'bg-rose-50')}>
                    <p className="font-semibold">
                      {row ? `${row.productName} — ${row.value}` : `SKU #${r.skuId}`}
                    </p>
                    {r.diff.map((d) => (
                      <p key={d.field} className="text-xs text-ink-soft">
                        {FIELD_LABEL[d.field]}: {d.field === 'price' ? formatVND(Number(d.before)) : (d.before ?? '—')} →{' '}
                        <b className="text-ink">{d.field === 'price' ? formatVND(Number(d.after)) : (d.after ?? '—')}</b>
                      </p>
                    ))}
                    {r.errors.map((e) => (
                      <p key={e} className="text-xs font-semibold text-rose-700">{e}</p>
                    ))}
                  </li>
                );
              })}
          </ul>
          {preview.valid && (
            <input
              className="input mt-4"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={300}
              placeholder="Lý do (ghi vào sổ kho và nhật ký, không bắt buộc)"
            />
          )}
          <div className="mt-5 flex gap-3">
            <Button variant="ghost" wide onClick={() => setPreview(null)}>
              Quay lại sửa
            </Button>
            <Button wide disabled={!preview.valid || !preview.changedSkus} loading={applyMut.isPending} onClick={() => applyMut.mutate()}>
              Áp dụng
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
