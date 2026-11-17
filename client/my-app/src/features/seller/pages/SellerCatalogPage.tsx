import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { Download, FileSpreadsheet, Search, Upload, X } from 'lucide-react';
import axios from 'axios';
import { errorMessage } from '../../auth/lib/AuthContext';
import {
  catalogControllerApply,
  catalogControllerBulk,
  catalogControllerPreview,
  catalogControllerProducts,
  catalogControllerSkus,
  categoryControllerFindAll,
  promotionControllerFindAll,
} from '../../../api/hooks';
import type {
  CatalogControllerBulkBody,
  CatalogControllerPreview200,
  CatalogControllerSkus200ItemsItem,
} from '../../../api/hooks';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { Pagination } from '../../../shared/components/Pagination';
import { formatVND, pickName } from '../../../shared/lib/format';

type Tab = 'skus' | 'products' | 'excel';
type SkuRow = CatalogControllerSkus200ItemsItem;
type Edit = { price?: number; stock?: number; lowStockThreshold?: number | null; weightGram?: number | null; sellerSku?: string | null };
type EditField = keyof Edit;

const FIELD_LABEL: Record<string, string> = {
  price: 'Giá',
  stock: 'Tồn',
  lowStockThreshold: 'Ngưỡng sắp hết',
  weightGram: 'Cân nặng (g)',
  sellerSku: 'Mã SKU',
};

const PAGE = 50;

/** Catalog quy mô lớn (GĐ5.3, 5.4, 5.7). */
export function SellerCatalogPage() {
  const [tab, setTab] = useState<Tab>('skus');
  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-12">
      <div className="border-b border-line pb-4">
        <h1 className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-ink">
          <span className="inline-block h-5 w-2 rounded-full bg-accent" />
          Catalog
        </h1>
        <p className="mt-1 text-xs text-ink-soft">Sửa nhanh giá, tồn cho nhiều SKU; ẩn/hiện, gắn danh mục, áp khuyến mãi hàng loạt; xem điểm hoàn thiện</p>
      </div>
      <div className="flex gap-1">
        {(
          [
            ['skus', 'Sửa nhanh giá & tồn'],
            ['products', 'Sản phẩm & điểm hoàn thiện'],
            ['excel', 'Nhập / Xuất Excel'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={clsx(
              'rounded-xl px-3 py-1.5 text-xs font-semibold',
              tab === id ? 'bg-accent text-white' : 'text-ink-soft hover:bg-white hover:text-ink',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'skus' ? <QuickEditGrid /> : tab === 'products' ? <ProductBulkTable /> : <ExcelPanel />}
    </div>
  );
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative w-full sm:w-72">
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-8 w-full rounded-xl border border-line bg-white pl-9 pr-8 text-xs outline-none focus:border-accent"
      />
      {value && (
        <button type="button" onClick={() => onChange('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-soft">
          <X size={13} />
        </button>
      )}
    </div>
  );
}

/** GĐ5.3: sửa trực tiếp trên lưới, xem trước thay đổi rồi áp một lần (lỗi một dòng thì không ghi dòng nào). */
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
      field === 'sellerSku' ? raw.trim() || null : raw.trim() === '' ? (field === 'price' || field === 'stock' ? undefined : null) : Number(raw);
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
      field === 'sellerSku' ? 'text-left' : 'text-right',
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
              <th className="w-36 px-3 py-2.5">Mã SKU</th>
              <th className="w-32 px-3 py-2.5 text-right">Giá</th>
              <th className="w-24 px-3 py-2.5 text-right">Tồn</th>
              <th className="w-24 px-3 py-2.5 text-right">Ngưỡng</th>
              <th className="w-24 px-3 py-2.5 text-right">Cân nặng (g)</th>
              <th className="w-36 px-3 py-2.5 text-right">Gợi ý nhập</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {rows.map((row) => {
              const low = row.stock <= (row.lowStockThreshold ?? 5);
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
                  <td className="px-3 py-2">
                    <input className={inputCls(row, 'sellerSku')} value={valueOf(row, 'sellerSku')} onChange={(e) => setField(row, 'sellerSku', e.target.value)} maxLength={64} />
                  </td>
                  {(['price', 'stock', 'lowStockThreshold', 'weightGram'] as const).map((f) => (
                    <td key={f} className="px-3 py-2">
                      <input
                        className={inputCls(row, f)}
                        inputMode="numeric"
                        value={valueOf(row, f)}
                        placeholder={f === 'lowStockThreshold' ? '5' : ''}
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

/** GĐ5.4 + GĐ5.7: chọn nhiều sản phẩm để ẩn/hiện, gắn danh mục, áp khuyến mãi; điểm hoàn thiện kèm gợi ý. */
function ProductBulkTable() {
  const queryClient = useQueryClient();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'score_asc' | 'score_desc' | 'newest'>('score_asc');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [categoryId, setCategoryId] = useState('');
  const [promotionId, setPromotionId] = useState('');

  const productsQuery = useQuery({
    queryKey: ['/seller/catalog/products', q, sort, page],
    queryFn: () => catalogControllerProducts({ q: q || undefined, sort, page, limit: PAGE }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
  const { data: categories = [] } = useQuery({
    queryKey: ['/categories'],
    queryFn: () => categoryControllerFindAll().then((r) => r.data),
    staleTime: 600_000,
  });
  const { data: promotions = [] } = useQuery({
    queryKey: ['/promotions', 'bulk-targets'],
    queryFn: () => promotionControllerFindAll().then((r) => r.data),
    select: (list) => list.filter((p) => (p.type === 'DISCOUNT' || p.type === 'COMBO') && p.isActive && !p.deletedAt),
  });
  const rows = productsQuery.data?.items ?? [];
  const catName = (id: number) => pickName((categories.find((c) => c.id === id)?.translations ?? []) as never) ?? `#${id}`;

  const bulk = useMutation({
    mutationFn: (body: CatalogControllerBulkBody) => catalogControllerBulk(body).then((r) => r.data),
    onSuccess: (res) => {
      const skipped = res.skipped.length ? `, bỏ qua ${res.skipped.length}` : '';
      toast.success(`Đã cập nhật ${res.changed} sản phẩm${skipped}`);
      setSelected(new Set());
      queryClient.invalidateQueries({ queryKey: ['/seller/catalog/products'] });
      queryClient.invalidateQueries({ queryKey: ['/seller/catalog/skus'] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const run = (action: CatalogControllerBulkBody['action']) =>
    bulk.mutate({
      action,
      productIds: [...selected],
      ...(action.includes('CATEGORY') ? { categoryId: Number(categoryId) } : {}),
      ...(action === 'APPLY_PROMOTION' ? { promotionId: Number(promotionId) } : {}),
    });
  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.productId));

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-xs">
      <div className="flex flex-col gap-3 border-b border-line bg-stone-50/60 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Tìm tên sản phẩm…" />
        <div className="flex items-center gap-3 text-xs text-ink-soft">
          <span>
            Điểm TB: <b className="text-ink">{productsQuery.data?.averageScore ?? 0}/100</b>
          </span>
          <select className="input h-8 py-0 text-xs" value={sort} onChange={(e) => { setSort(e.target.value as typeof sort); setPage(1); }}>
            <option value="score_asc">Điểm thấp trước</option>
            <option value="score_desc">Điểm cao trước</option>
            <option value="newest">Mới nhất</option>
          </select>
        </div>
      </div>

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-amber-50/60 px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-ink">Đã chọn {selected.size} sản phẩm</span>
          <button type="button" disabled={bulk.isPending} onClick={() => run('HIDE')} className="rounded-lg border border-line bg-white px-2.5 py-1 font-semibold">Ẩn</button>
          <button type="button" disabled={bulk.isPending} onClick={() => run('SHOW')} className="rounded-lg border border-line bg-white px-2.5 py-1 font-semibold">Hiện</button>
          <span className="mx-1 h-4 w-px bg-line" />
          <select className="input h-7 w-44 py-0 text-xs" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">-- Danh mục --</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{catName(c.id)}</option>
            ))}
          </select>
          <button type="button" disabled={!categoryId || bulk.isPending} onClick={() => run('ADD_CATEGORY')} className="rounded-lg bg-accent px-2.5 py-1 font-semibold text-white disabled:opacity-50">Gắn</button>
          <button type="button" disabled={!categoryId || bulk.isPending} onClick={() => run('REMOVE_CATEGORY')} className="rounded-lg border border-line bg-white px-2.5 py-1 font-semibold disabled:opacity-50">Bỏ</button>
          <span className="mx-1 h-4 w-px bg-line" />
          <select className="input h-7 w-48 py-0 text-xs" value={promotionId} onChange={(e) => setPromotionId(e.target.value)}>
            <option value="">-- Khuyến mãi (giảm giá/combo) --</option>
            {promotions.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <button type="button" disabled={!promotionId || bulk.isPending} onClick={() => run('APPLY_PROMOTION')} className="rounded-lg bg-accent px-2.5 py-1 font-semibold text-white disabled:opacity-50">Áp</button>
          <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-ink-soft hover:text-ink">Bỏ chọn</button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-line bg-stone-50/90 text-[11px] font-semibold uppercase tracking-wider text-ink-soft/80">
            <tr>
              <th className="w-8 py-2.5 pl-3.5">
                <input type="checkbox" aria-label="Chọn tất cả trên trang" checked={allOnPage} onChange={() => setSelected(allOnPage ? new Set() : new Set(rows.map((r) => r.productId)))} />
              </th>
              <th className="px-3 py-2.5">Sản phẩm</th>
              <th className="w-28 px-3 py-2.5">Trạng thái</th>
              <th className="w-28 px-3 py-2.5 text-right">Giá từ</th>
              <th className="w-20 px-3 py-2.5 text-right">Tồn</th>
              <th className="w-72 px-3 py-2.5">Điểm hoàn thiện</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {rows.map((r) => (
              <tr key={r.productId}>
                <td className="py-2 pl-3.5">
                  <input type="checkbox" aria-label={`Chọn sản phẩm #${r.productId}`} checked={selected.has(r.productId)} onChange={() => toggle(r.productId)} />
                </td>
                <td className="px-3 py-2">
                  <Link to={`/seller/products/${r.productId}/edit`} className="font-semibold text-ink hover:underline">{r.name}</Link>
                  <p className="text-[11px] text-ink-soft">
                    #{r.productId} · {r.skuCount} phân loại{r.categoryIds.length ? ` · ${r.categoryIds.map(catName).join(', ')}` : ' · chưa có danh mục'}
                  </p>
                </td>
                <td className="px-3 py-2 text-[11px]">
                  <span className={r.isPublic ? 'text-emerald-700' : 'text-ink-soft'}>{r.isPublic ? 'Đang hiện' : 'Đang ẩn'}</span>
                  <p className="text-ink-soft">{r.moderationStatus === 'APPROVED' ? 'Đã duyệt' : r.moderationStatus === 'PENDING' ? 'Chờ duyệt' : 'Bị từ chối'}</p>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{r.minPrice == null ? '—' : formatVND(r.minPrice)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.totalStock}</td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-24 overflow-hidden rounded-full bg-stone-100">
                      <div
                        className={clsx('h-full rounded-full', r.score >= 80 ? 'bg-emerald-500' : r.score >= 50 ? 'bg-amber-500' : 'bg-rose-500')}
                        style={{ width: `${r.score}%` }}
                      />
                    </div>
                    <span className="font-bold tabular-nums text-ink">{r.score}</span>
                  </div>
                  {r.missing.length > 0 && (
                    <p className="mt-1 text-[11px] text-ink-soft" title={r.missing.map((m) => `+${m.points}: ${m.label}`).join('\n')}>
                      +{r.missing[0].points}: {r.missing[0].label}
                      {r.missing.length > 1 && ` (và ${r.missing.length - 1} gợi ý khác)`}
                    </p>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="p-10 text-center text-xs text-ink-soft">{productsQuery.isPending ? 'Đang tải…' : 'Không có sản phẩm'}</p>}
      </div>
      {(productsQuery.data?.total ?? 0) > PAGE && (
        <div className="border-t border-line px-4 py-2.5">
          <Pagination page={page} totalPages={Math.ceil((productsQuery.data?.total ?? 0) / PAGE)} onPage={setPage} />
        </div>
      )}
    </div>
  );
}

type ImportPreview = {
  rows: Array<{ row: number; kind: 'UPDATE' | 'CREATE' | 'ERROR'; ok: boolean; label: string; errors: string[]; changes: string[] }>;
  valid: boolean;
  updates: number;
  creates: number;
  errors: number;
};

const saveBlob = (data: Blob, name: string) => {
  const url = URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** GĐ5.1–5.2: xuất catalog, nhập file Excel (kiểm từng dòng → tải file kết quả → xác nhận mới ghi). */
function ExcelPanel() {
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [busy, setBusy] = useState<'' | 'export' | 'template' | 'preview' | 'report' | 'apply'>('');

  const download = async (kind: 'export' | 'template') => {
    setBusy(kind);
    try {
      const url = kind === 'export' ? '/seller/catalog/export.xlsx' : '/seller/catalog/import/template.xlsx';
      const res = await axios.get(url, { responseType: 'blob' });
      saveBlob(res.data, kind === 'export' ? `catalog-${new Date().toISOString().slice(0, 10)}.xlsx` : 'mau-nhap-catalog.xlsx');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy('');
    }
  };
  const form = () => {
    const f = new FormData();
    f.append('file', file!);
    return f;
  };
  const check = async () => {
    if (!file) return;
    setBusy('preview');
    try {
      const res = await axios.post<ImportPreview>('/seller/catalog/import/preview', form());
      setPreview(res.data);
    } catch (err) {
      setPreview(null);
      toast.error(errorMessage(err));
    } finally {
      setBusy('');
    }
  };
  const report = async () => {
    setBusy('report');
    try {
      const res = await axios.post('/seller/catalog/import/report', form(), { responseType: 'blob' });
      saveBlob(res.data, 'ket-qua-nhap-catalog.xlsx');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy('');
    }
  };
  const apply = async () => {
    setBusy('apply');
    try {
      const res = await axios.post<{ updated: number; created: number }>('/seller/catalog/import/apply', form());
      toast.success(`Đã cập nhật ${res.data.updated} SKU, tạo ${res.data.created} sản phẩm nháp`);
      setPreview(null);
      setFile(null);
      queryClient.invalidateQueries({ queryKey: ['/seller/catalog/skus'] });
      queryClient.invalidateQueries({ queryKey: ['/seller/catalog/products'] });
    } catch (err) {
      toast.error(errorMessage(err));
      void check();
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
            <Download size={16} aria-hidden /> Xuất catalog
          </h2>
          <p className="mt-1 text-xs text-ink-soft">Mọi SKU còn bán: giá, tồn, ngưỡng, cân nặng, mã SKU. Sửa trong Excel rồi nhập lại ở bên cạnh.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button loading={busy === 'export'} onClick={() => download('export')}>Tải catalog (.xlsx)</Button>
            <Button variant="soft" loading={busy === 'template'} onClick={() => download('template')}>Tải file mẫu</Button>
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
            <Upload size={16} aria-hidden /> Nhập từ Excel
          </h2>
          <p className="mt-1 text-xs text-ink-soft">Dòng có ID SKU là sửa SKU; dòng trống ID SKU là sản phẩm mới (tạo dạng nháp). Hệ thống kiểm trước, bạn xác nhận mới ghi.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-semibold hover:border-accent">
              <FileSpreadsheet size={14} aria-hidden />
              {file ? file.name : 'Chọn file .xlsx'}
              <input
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="hidden"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setPreview(null);
                }}
              />
            </label>
            <Button disabled={!file} loading={busy === 'preview'} onClick={check}>Kiểm tra file</Button>
          </div>
        </div>
      </div>

      {preview && (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-xs">
          <div className="flex flex-wrap items-center gap-3 border-b border-line bg-stone-50/60 p-3.5 text-xs">
            <span className="font-semibold text-ink">
              {preview.updates} SKU thay đổi · {preview.creates} sản phẩm mới ·{' '}
              <span className={preview.errors ? 'text-rose-700' : 'text-emerald-700'}>{preview.errors} dòng lỗi</span>
            </span>
            <Button variant="soft" loading={busy === 'report'} onClick={report}>Tải file kết quả</Button>
            <Button className="ml-auto" disabled={!preview.valid} loading={busy === 'apply'} onClick={apply}>
              Ghi vào catalog
            </Button>
          </div>
          {!preview.valid && <p className="border-b border-line bg-rose-50 px-4 py-2 text-xs text-rose-700">Còn dòng lỗi nên chưa ghi được. Sửa file (xem file kết quả) rồi chọn lại.</p>}
          <div className="max-h-[28rem] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-line bg-stone-50 text-[11px] font-semibold uppercase tracking-wider text-ink-soft/80">
                <tr>
                  <th className="w-16 px-3 py-2">Dòng</th>
                  <th className="w-24 px-3 py-2">Loại</th>
                  <th className="px-3 py-2">Nội dung</th>
                  <th className="px-3 py-2">Kết quả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {preview.rows.map((r) => (
                  <tr key={r.row} className={r.ok ? '' : 'bg-rose-50/60'}>
                    <td className="px-3 py-2 font-mono">{r.row}</td>
                    <td className="px-3 py-2">{r.kind === 'CREATE' ? 'Tạo mới' : r.kind === 'UPDATE' ? 'Sửa SKU' : 'Lỗi'}</td>
                    <td className="px-3 py-2">{r.label || '—'}</td>
                    <td className="px-3 py-2">
                      {r.ok ? (r.changes.length ? r.changes.join('; ') : 'Không đổi') : <span className="font-semibold text-rose-700">{r.errors.join('; ')}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

