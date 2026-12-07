import { SemanticSuggestions } from '@/features/ai-shopping/components/SemanticSuggestions';
import { useMemo, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import {
  useBrandControllerFindAll,
  useCategoryControllerFindAll,
  useProductControllerFindAll,
} from '@/api/hooks';
import type {
  CategoryControllerFindAll200Item,
  ProductControllerFindAllParams,
} from '@/api/hooks';
import { Pagination } from '@/components/common/Pagination';
import { ProductCard } from '@/features/catalog/components/product/ProductCard';
import { ProductFilter } from '@/features/catalog/components/filters/ProductFilter';
import { AttributeFilter } from '@/features/catalog/components/filters/AttributeFilter';
import { tr } from '@/lib/i18n';

const PAGE_SIZE = 15;

const SORTS = [
  { key: 'new', label: tr('catalog.moi_nhat'), sortBy: 'createdAt', order: 'desc' },
  { key: 'cheap', label: tr('catalog.gia_thap_den_cao'), sortBy: 'price', order: 'asc' },
  { key: 'expensive', label: tr('catalog.gia_cao_den_thap'), sortBy: 'price', order: 'desc' },
] as const;

type SortKey = (typeof SORTS)[number]['key'];

const FILTER_KEYS = ['keyword', 'anyKeyword', 'brandId', 'categoryId', 'sellerId', 'minPrice', 'maxPrice', 'minRating'];

/** Có đang lọc/tìm kiếm không (khi đó Sàn Mua Sắm ẩn phần giới thiệu, chỉ hiện kết quả). */
export function hasProductFilters(searchParams: URLSearchParams): boolean {
  return FILTER_KEYS.some((k) => !!searchParams.get(k));
}

/** Đọc bộ lọc trên URL thành tham số gọi API danh sách sản phẩm. */
function toQueryParams(searchParams: URLSearchParams): ProductControllerFindAllParams {
  const p: ProductControllerFindAllParams = {
    page: Number(searchParams.get('page') ?? 1),
    limit: PAGE_SIZE,
    sortBy: 'createdAt',
    order: 'desc',
  };
  const num = (k: string) => {
    const v = searchParams.get(k);
    return v ? Number(v) : undefined;
  };
  p.brandId = num('brandId');
  p.categoryId = num('categoryId');
  p.sellerId = num('sellerId');
  p.minPrice = num('minPrice');
  p.maxPrice = num('maxPrice');
  p.minRating = num('minRating');
  const kw = searchParams.get('keyword');
  if (kw) p.keyword = kw;
  const anyKw = searchParams.get('anyKeyword');
  if (anyKw) p.anyKeyword = anyKw;
  const attrs = searchParams.get('attrs');
  if (attrs && p.categoryId) p.attrs = attrs;
  const sortBy = searchParams.get('sortBy');
  if (sortBy === 'price' || sortBy === 'createdAt') p.sortBy = sortBy;
  const order = searchParams.get('order');
  if (order === 'asc' || order === 'desc') p.order = order;
  for (const key of Object.keys(p) as (keyof ProductControllerFindAllParams)[]) {
    if (p[key] === undefined) delete p[key];
  }
  return p;
}

/**
 * Lưới sản phẩm có bộ lọc (danh mục, thương hiệu, gian hàng, giá, đánh giá), sắp xếp và phân trang.
 * Mọi bộ lọc nằm trên URL để chia sẻ link và quay lại trang trước vẫn giữ kết quả.
 */
export function ProductBrowser({
  header,
}: {
  /** Phần đầu khu kết quả, nhận tổng số sản phẩm tìm được (undefined khi đang tải). */
  header?: (total: number | undefined) => ReactNode;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const params = useMemo(() => toQueryParams(searchParams), [searchParams]);

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    // Đổi danh mục thì bỏ lọc thuộc tính của danh mục cũ.
    if (key === 'categoryId') next.delete('attrs');
    setSearchParams(next);
  };

  const productQuery = useProductControllerFindAll(params, {
    query: { select: (res) => res.data },
  });
  const brandQuery = useBrandControllerFindAll({ query: { select: (res) => res.data } });
  const categoryQuery = useCategoryControllerFindAll({ query: { select: (res) => res.data } });

  const result = productQuery.data;
  const totalPages = result ? Math.max(1, Math.ceil(result.total / result.limit)) : 1;
  const currentPage = result?.page ?? 1;
  const categoryId = searchParams.get('categoryId');
  const brandId = searchParams.get('brandId');
  const hasFilters = hasProductFilters(searchParams);
  // Từ khóa người dùng gõ (tìm thường hoặc tìm bằng AI) -> gợi ý gần nghĩa khi ra ít kết quả
  const searchText = (searchParams.get('keyword') ?? searchParams.get('anyKeyword')?.replace(/,/g, ' ') ?? '').trim();
  const showSemantic = !!searchText && !!result && result.page === 1 && result.total < 4;

  const byName = (a: CategoryControllerFindAll200Item, b: CategoryControllerFindAll200Item) =>
    (a.name ?? '').localeCompare(b.name ?? '', 'vi');
  const parentCategories = useMemo(
    () => (categoryQuery.data ?? []).filter((c) => !c.parentId).sort(byName),
    [categoryQuery.data],
  );
  const childrenByParent = useMemo(() => {
    const map = new Map<number, CategoryControllerFindAll200Item[]>();
    for (const c of categoryQuery.data ?? []) {
      if (!c.parentId) continue;
      map.set(c.parentId, [...(map.get(c.parentId) ?? []), c]);
    }
    for (const list of map.values()) list.sort(byName);
    return map;
  }, [categoryQuery.data]);

  const sortKey: SortKey =
    params.sortBy === 'price' ? (params.order === 'asc' ? 'cheap' : 'expensive') : 'new';
  const clearAll = () => setSearchParams(new URLSearchParams());

  return (
    <>
    {header?.(result?.total)}
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[230px_1fr]">
      <div>
        <ProductFilter
          brands={brandQuery.data ?? []}
          parentCategories={parentCategories}
          childrenByParent={childrenByParent}
          categoryId={categoryId}
          brandId={brandId}
          hasFilters={hasFilters}
          onFilter={setParam}
          onClearAll={clearAll}
        />
        {categoryId && (
          <AttributeFilter
            categoryId={Number(categoryId)}
            value={searchParams.get('attrs')}
            onChange={(v) => setParam('attrs', v)}
          />
        )}
      </div>

      <section>
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line/60 bg-white px-3 py-2.5">
          <span className="text-xs text-ink-soft">{tr('catalog.sap_xep_theo')}</span>
          {SORTS.map((s) => (
            <button
              key={s.key}
              className={clsx(
                'rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
                sortKey === s.key ? 'bg-ink text-white' : 'text-ink hover:bg-paper-emit hover:text-accent',
              )}
              onClick={() => {
                const next = new URLSearchParams(searchParams);
                next.set('sortBy', s.sortBy);
                next.set('order', s.order);
                next.delete('page');
                setSearchParams(next);
              }}
            >
              {s.label}
            </button>
          ))}
          <span className="ml-auto hidden items-center gap-2 text-xs text-ink-soft sm:flex">
            <span>
              {tr('catalog.trang')} {currentPage}/{totalPages}
            </span>
            <button
              className="grid h-7 w-7 place-items-center rounded-full border border-line-strong bg-white text-ink transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
              disabled={currentPage <= 1}
              onClick={() => setParam('page', String(currentPage - 1))}
              aria-label={tr('catalog.trang_truoc')}
            >
              <ChevronLeft size={14} aria-hidden />
            </button>
            <button
              className="grid h-7 w-7 place-items-center rounded-full border border-line-strong bg-white text-ink transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
              disabled={currentPage >= totalPages}
              onClick={() => setParam('page', String(currentPage + 1))}
              aria-label={tr('catalog.trang_sau')}
            >
              <ChevronRight size={14} aria-hidden />
            </button>
          </span>
        </div>

        {productQuery.isPending ? (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className="animate-pulse" aria-hidden>
                <div className="aspect-[3/4] rounded-lg bg-paper-emit" />
                <div className="mt-2 h-3 w-4/5 rounded bg-paper-emit" />
                <div className="mt-2 h-4 w-1/2 rounded bg-paper-emit" />
              </div>
            ))}
          </div>
        ) : result && result.data.length === 0 ? (
          <div className="mt-4 flex flex-col items-center gap-4 rounded-lg border border-line/60 bg-white px-6 py-20 text-center">
            <Search size={36} className="text-ink-soft/40" aria-hidden />
            <p className="text-base font-bold text-ink">{tr('catalog.khong_tim_thay_san_pham')}</p>
            <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
              {tr('catalog.thu_xoa_bot_bo_loc_hoac')}
            </p>
            {hasFilters && (
              <button
                className="mt-1 rounded-full bg-accent px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-strong"
                onClick={clearAll}
              >
                {tr('catalog.xoa_tat_ca_bo_loc')}
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
              {result?.data.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
            <Pagination
              page={currentPage}
              totalPages={totalPages}
              onPage={(page) => setParam('page', String(page))}
            />
          </>
        )}
        {showSemantic && <SemanticSuggestions query={searchText} excludeIds={result?.data.map((p) => p.id)} />}
      </section>
    </div>
    </>
  );
}
