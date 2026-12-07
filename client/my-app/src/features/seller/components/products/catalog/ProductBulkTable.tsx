import { useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { errorMessage } from '@/features/auth/context/AuthContext';
import {
  catalogControllerBulk,
  catalogControllerProducts,
  categoryControllerFindAll,
  promotionControllerFindAll,
} from '@/api/hooks';
import type {
  CatalogControllerBulkBody
} from '@/api/hooks';
import { Pagination } from '@/components/common/Pagination';
import { formatVND } from '@/utils/format';
import { SearchBox } from '@/features/seller/components/products/catalog/SearchBox';
import { PAGE } from '@/features/seller/components/products/catalog/catalogConfig';

/** GĐ5.4 + GĐ5.7: chọn nhiều sản phẩm để ẩn/hiện, gắn danh mục, áp khuyến mãi; điểm hoàn thiện kèm gợi ý. */
export /** GĐ5.4 + GĐ5.7: chọn nhiều sản phẩm để ẩn/hiện, gắn danh mục, áp khuyến mãi; điểm hoàn thiện kèm gợi ý. */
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
    // Chung khóa với useCategoryControllerFindAll (menu, form sản phẩm) -> lưu nguyên AxiosResponse, bóc bằng select.
    queryKey: ['/categories'],
    queryFn: ({ signal }) => categoryControllerFindAll({ signal }),
    select: (r) => r.data,
    staleTime: 600_000,
  });
  const { data: promotions = [] } = useQuery({
    queryKey: ['/promotions', 'bulk-targets'],
    queryFn: () => promotionControllerFindAll().then((r) => r.data),
    select: (list) => list.filter((p) => (p.type === 'DISCOUNT' || p.type === 'COMBO') && p.isActive),
  });
  const rows = productsQuery.data?.items ?? [];
  const catName = (id: number) => categories.find((c) => c.id === id)?.name ?? `#${id}`;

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
      <div className="flex flex-col gap-3 border-b border-line bg-paper-emit/60 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Tìm tên sản phẩm…" />
        <div className="flex items-center gap-3 text-sm text-ink-soft">
          <span>
            Điểm TB: <b className="text-ink">{productsQuery.data?.averageScore ?? 0}/100</b>
          </span>
          <select className="input h-8 py-0 text-sm" value={sort} onChange={(e) => { setSort(e.target.value as typeof sort); setPage(1); }}>
            <option value="score_asc">Điểm thấp trước</option>
            <option value="score_desc">Điểm cao trước</option>
            <option value="newest">Mới nhất</option>
          </select>
        </div>
      </div>

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-gold-soft/60 px-3.5 py-2.5 text-sm">
          <span className="font-semibold text-ink">Đã chọn {selected.size} sản phẩm</span>
          <button type="button" disabled={bulk.isPending} onClick={() => run('HIDE')} className="rounded-lg border border-line bg-white px-2.5 py-1 font-semibold">Ẩn</button>
          <button type="button" disabled={bulk.isPending} onClick={() => run('SHOW')} className="rounded-lg border border-line bg-white px-2.5 py-1 font-semibold">Hiện</button>
          <span className="mx-1 h-4 w-px bg-line" />
          <select className="input h-7 w-44 py-0 text-sm" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">-- Danh mục --</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{catName(c.id)}</option>
            ))}
          </select>
          <button type="button" disabled={!categoryId || bulk.isPending} onClick={() => run('ADD_CATEGORY')} className="rounded-lg bg-accent px-2.5 py-1 font-semibold text-white disabled:opacity-50">Gắn</button>
          <button type="button" disabled={!categoryId || bulk.isPending} onClick={() => run('REMOVE_CATEGORY')} className="rounded-lg border border-line bg-white px-2.5 py-1 font-semibold disabled:opacity-50">Bỏ</button>
          <span className="mx-1 h-4 w-px bg-line" />
          <select className="input h-7 w-48 py-0 text-sm" value={promotionId} onChange={(e) => setPromotionId(e.target.value)}>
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
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-paper-emit/90 text-xs font-semibold uppercase tracking-wider text-ink-soft/80">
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
                  <p className="text-xs text-ink-soft">
                    #{r.productId} · {r.skuCount} phân loại{r.categoryIds.length ? ` · ${r.categoryIds.map(catName).join(', ')}` : ' · chưa có danh mục'}
                  </p>
                </td>
                <td className="px-3 py-2 text-xs">
                  <span className={r.isPublic ? 'text-success' : 'text-ink-soft'}>{r.isPublic ? 'Đang hiện' : 'Đang ẩn'}</span>
                  <p className="text-ink-soft">{r.moderationStatus === 'APPROVED' ? 'Đã duyệt' : r.moderationStatus === 'PENDING' ? 'Chờ duyệt' : 'Bị từ chối'}</p>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{r.minPrice == null ? '—' : formatVND(r.minPrice)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.totalStock}</td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-24 overflow-hidden rounded-full bg-paper-emit">
                      <div
                        className={clsx('h-full rounded-full', r.score >= 80 ? 'bg-success' : r.score >= 50 ? 'bg-gold' : 'bg-accent')}
                        style={{ width: `${r.score}%` }}
                      />
                    </div>
                    <span className="font-bold tabular-nums text-ink">{r.score}</span>
                  </div>
                  {r.missing.length > 0 && (
                    <p className="mt-1 text-xs text-ink-soft" title={r.missing.map((m) => `+${m.points}: ${m.label}`).join('\n')}>
                      +{r.missing[0].points}: {r.missing[0].label}
                      {r.missing.length > 1 && ` (và ${r.missing.length - 1} gợi ý khác)`}
                    </p>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="p-10 text-center text-sm text-ink-soft">{productsQuery.isPending ? 'Đang tải…' : 'Không có sản phẩm'}</p>}
      </div>
      {(productsQuery.data?.total ?? 0) > PAGE && (
        <div className="border-t border-line px-4 py-2.5">
          <Pagination page={page} totalPages={Math.ceil((productsQuery.data?.total ?? 0) / PAGE)} onPage={setPage} />
        </div>
      )}
    </div>
  );
}
