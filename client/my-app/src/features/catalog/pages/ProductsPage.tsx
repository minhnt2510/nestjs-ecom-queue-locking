import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { parseSearchIntent, type SearchIntentResult } from '../../assistant/lib/api';
import { errorMessage } from '../../auth/lib/AuthContext';
import {
  useBrandControllerFindAll,
  useCategoryControllerFindAll,
  useProductControllerFindAll,
} from '../../../api/hooks';
import type {
  CategoryControllerFindAll200Item,
  ProductControllerFindAllParams,
} from '../../../api/hooks';
import { Pagination } from '../../../shared/components/Pagination';
import { ProductCard } from '../components/ProductCard';
import { ProductFilter } from '../components/ProductFilter';
import { AttributeFilter } from '../components/AttributeFilter';
import { formatVND, pickName } from '../../../shared/lib/format';

const PAGE_SIZE = 12;

const SORTS = [
  { key: 'new', label: 'Mới nhất', sortBy: 'createdAt', order: 'desc' },
  { key: 'cheap', label: 'Giá: thấp đến cao', sortBy: 'price', order: 'asc' },
  { key: 'expensive', label: 'Giá: cao đến thấp', sortBy: 'price', order: 'desc' },
] as const;

type SortKey = (typeof SORTS)[number]['key'];

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const params = useMemo(() => {
    const p: ProductControllerFindAllParams = {
      page: Number(searchParams.get('page') ?? 1),
      limit: PAGE_SIZE,
      sortBy: 'createdAt',
      order: 'desc',
    };
    const brandId = searchParams.get('brandId');
    const categoryId = searchParams.get('categoryId');
    const sellerId = searchParams.get('sellerId');
    const min = searchParams.get('minPrice');
    const max = searchParams.get('maxPrice');
    const kw = searchParams.get('keyword');
    if (brandId) p.brandId = Number(brandId);
    if (categoryId) p.categoryId = Number(categoryId);
    if (sellerId) p.sellerId = Number(sellerId);
    if (min) p.minPrice = Number(min);
    if (max) p.maxPrice = Number(max);
    if (kw) p.keyword = kw;
    const minRating = searchParams.get('minRating');
    if (minRating) p.minRating = Number(minRating);
    const attrs = searchParams.get('attrs');
    if (attrs && categoryId) p.attrs = attrs;
    const sortBy = searchParams.get('sortBy');
    if (sortBy === 'price' || sortBy === 'createdAt') p.sortBy = sortBy;
    const order = searchParams.get('order');
    if (order === 'asc' || order === 'desc') p.order = order;
    return p;
  }, [searchParams]);

  const productQuery = useProductControllerFindAll(params, {
    query: { select: (res) => res.data },
  });
  const brandQuery = useBrandControllerFindAll({
    query: { select: (res) => res.data },
  });
  const categoryQuery = useCategoryControllerFindAll({
    query: { select: (res) => res.data },
  });

  const result = productQuery.data;
  const totalPages = result
    ? Math.max(1, Math.ceil(result.total / result.limit))
    : 1;
  const currentPage = result?.page ?? 1;
  const categoryId = searchParams.get('categoryId');
  const brandId = searchParams.get('brandId');
  const activeCategory = categoryQuery.data?.find(
    (c) => String(c.id) === categoryId,
  );
  const categoryName = activeCategory
    ? pickName(activeCategory.translations) ?? `Danh mục ${activeCategory.id}`
    : undefined;

  // cây danh mục phân cấp: nhóm cha, mỗi nhóm có danh mục con
  const parentCategories = useMemo(() => {
    return (categoryQuery.data ?? [])
      .filter((c) => !c.parentCategoryId)
      .sort((a, b) =>
        (pickName(a.translations) ?? '').localeCompare(
          pickName(b.translations) ?? '',
          'vi',
        ),
      );
  }, [categoryQuery.data]);

  const childrenByParent = useMemo(() => {
    const map = new Map<number, CategoryControllerFindAll200Item[]>();
    for (const c of categoryQuery.data ?? []) {
      if (!c.parentCategoryId) continue;
      const list = map.get(c.parentCategoryId) ?? [];
      list.push(c);
      map.set(c.parentCategoryId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) =>
        (pickName(a.translations) ?? '').localeCompare(
          pickName(b.translations) ?? '',
          'vi',
        ),
      );
    }
    return map;
  }, [categoryQuery.data]);

  const sortKey: SortKey =
    params.sortBy === 'price'
      ? params.order === 'asc'
        ? 'cheap'
        : 'expensive'
      : 'new';
  const hasFilters =
    !!searchParams.get('keyword') ||
    !!brandId ||
    !!categoryId ||
    !!searchParams.get('sellerId') ||
    !!searchParams.get('minPrice') ||
    !!searchParams.get('maxPrice') ||
    !!searchParams.get('minRating');

  const clearAll = () => setSearchParams(new URLSearchParams());

  // Tìm kiếm nâng cao bằng AI: câu tự nhiên → bộ lọc của trang (từ khóa, danh mục, khoảng giá, sắp xếp)
  const [aiQuery, setAiQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<SearchIntentResult | null>(null);
  const applyIntent = (r: SearchIntentResult, keyword: string | null) => {
    const next = new URLSearchParams();
    if (keyword) next.set('keyword', keyword);
    if (r.categoryId) next.set('categoryId', String(r.categoryId));
    if (r.brandId) next.set('brandId', String(r.brandId));
    if (r.minPrice) next.set('minPrice', String(r.minPrice));
    if (r.maxPrice) next.set('maxPrice', String(r.maxPrice));
    if (r.sortBy && r.order) {
      next.set('sortBy', r.sortBy);
      next.set('order', r.order);
    }
    setSearchParams(next);
  };
  const runAiSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = aiQuery.trim();
    if (q.length < 2 || aiLoading) return;
    setAiLoading(true);
    try {
      const { data } = await parseSearchIntent(q);
      setAiResult(data);
      applyIntent(data, data.keyword);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6">
      {/* breadcrumb */}
      <nav
        className="flex flex-wrap items-center gap-1.5 text-xs text-ink-soft"
        aria-label="Breadcrumb"
      >
        <Link to="/" className="transition-colors hover:text-accent">
          Trang chủ
        </Link>
        <span aria-hidden>/</span>
        <Link
          to="/products"
          className={clsx(
            'transition-colors hover:text-accent',
            !categoryName && 'font-semibold text-ink',
          )}
        >
          Sản phẩm
        </Link>
        {categoryName && (
          <>
            <span aria-hidden>/</span>
            <span className="font-semibold text-ink">{categoryName}</span>
          </>
        )}
        {searchParams.get('keyword') && (
          <>
            <span aria-hidden>/</span>
            <span className="font-semibold text-ink">
              “{searchParams.get('keyword')}”
            </span>
          </>
        )}
        </nav>

        <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h1 className="page-title">{categoryName ?? 'Sản phẩm'}</h1>
        <span className="text-sm text-ink-soft">
          {result ? `${result.total} mục` : 'đang tải…'}
        </span>
      </div>

      <div className="mt-6 grid grid-cols-1 items-start gap-4 lg:grid-cols-[230px_1fr]">
        <div>
          <ProductFilter
            brands={brandQuery.data ?? []}
            parentCategories={parentCategories}
            childrenByParent={childrenByParent}
            categoryId={categoryId}
            brandId={brandId}
            hasFilters={hasFilters}
            onFilter={(key, value) => {
              // Đổi danh mục thì bỏ lọc thuộc tính của danh mục cũ.
              if (key === 'categoryId') {
                const next = new URLSearchParams(searchParams);
                if (value) next.set(key, value);
                else next.delete(key);
                next.delete('attrs');
                next.delete('page');
                setSearchParams(next);
                return;
              }
              setParam(key, value);
            }}
            onClearAll={clearAll}
          />
          {categoryId && (
            <AttributeFilter categoryId={Number(categoryId)} value={searchParams.get('attrs')} onChange={(v) => setParam('attrs', v)} />
          )}
        </div>

        <section>
          {/* tìm kiếm nâng cao bằng AI */}
          <form
            onSubmit={runAiSearch}
            className="mb-3 rounded-lg bg-white px-3 py-2.5 shadow-[var(--shadow-card)]"
          >
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="shrink-0 text-gold" aria-hidden />
              <input
                className="input flex-1 !py-2 text-sm"
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                maxLength={300}
                placeholder="Mô tả thứ bạn cần, ví dụ: áo khoác nam dưới 500k, rẻ nhất trước"
                aria-label="Tìm kiếm bằng AI"
              />
              <button
                type="submit"
                disabled={aiLoading || aiQuery.trim().length < 2}
                className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-strong disabled:opacity-50"
              >
                {aiLoading ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Search size={14} aria-hidden />}
                Tìm bằng AI
              </button>
            </div>
            {aiResult && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-soft">
                <span>{aiResult.usedAi ? 'AI hiểu là:' : 'Đã lọc theo:'}</span>
                {aiResult.categoryName && <span className="rounded-full bg-paper-emit px-2 py-0.5 font-semibold text-ink">Danh mục: {aiResult.categoryName}</span>}
                {aiResult.brandName && <span className="rounded-full bg-paper-emit px-2 py-0.5 font-semibold text-ink">Thương hiệu: {aiResult.brandName}</span>}
                {(aiResult.minPrice || aiResult.maxPrice) && (
                  <span className="rounded-full bg-paper-emit px-2 py-0.5 font-semibold text-ink">
                    Giá: {aiResult.minPrice ? formatVND(aiResult.minPrice) : '0đ'} – {aiResult.maxPrice ? formatVND(aiResult.maxPrice) : 'không giới hạn'}
                  </span>
                )}
                {aiResult.sortBy === 'price' && (
                  <span className="rounded-full bg-paper-emit px-2 py-0.5 font-semibold text-ink">{aiResult.order === 'asc' ? 'Giá thấp trước' : 'Giá cao trước'}</span>
                )}
                {aiResult.keywords.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => applyIntent(aiResult, k)}
                    className={clsx(
                      'rounded-full border px-2 py-0.5 font-semibold transition-colors',
                      searchParams.get('keyword') === k ? 'border-accent bg-accent text-white' : 'border-line bg-white text-ink hover:border-accent hover:text-accent',
                    )}
                  >
                    {k}
                  </button>
                ))}
                {aiResult.keywords.length > 1 && <span>(bấm từ khóa để đổi)</span>}
              </div>
            )}
          </form>

          {/* sort bar */}
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-white px-3 py-2.5 shadow-[var(--shadow-card)]">
            <span className="text-xs text-ink-soft">Sắp xếp theo</span>
            {SORTS.map((s) => (
              <button
                key={s.key}
                className={clsx(
                  'rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                  sortKey === s.key
                    ? 'bg-accent text-white'
                    : 'text-ink hover:bg-paper-emit hover:text-accent',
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
                Trang {currentPage}/{totalPages}
              </span>
              <button
                className="grid h-7 w-7 place-items-center rounded-md border border-line-strong bg-white text-ink transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                disabled={currentPage <= 1}
                onClick={() => setParam('page', String(currentPage - 1))}
                aria-label="Trang trước"
              >
                <ChevronLeft size={14} aria-hidden />
              </button>
              <button
                className="grid h-7 w-7 place-items-center rounded-md border border-line-strong bg-white text-ink transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                disabled={currentPage >= totalPages}
                onClick={() => setParam('page', String(currentPage + 1))}
                aria-label="Trang sau"
              >
                <ChevronRight size={14} aria-hidden />
              </button>
            </span>
          </div>

          {productQuery.isPending ? (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {Array.from({ length: PAGE_SIZE }, (_, i) => (
                <div key={i} className="animate-pulse" aria-hidden>
                  <div className="aspect-square rounded-lg bg-paper-emit" />
                  <div className="mt-2 h-3 w-4/5 rounded bg-paper-emit" />
                  <div className="mt-2 h-4 w-1/2 rounded bg-paper-emit" />
                </div>
              ))}
            </div>
          ) : result && result.data.length === 0 ? (
            <div className="mt-4 flex flex-col items-center gap-4 rounded-lg bg-white px-6 py-20 text-center shadow-[var(--shadow-card)]">
              <Search size={36} className="text-ink-soft/40" aria-hidden />
              <p className="text-base font-bold text-ink">
                Không tìm thấy sản phẩm
              </p>
              <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
                Thử xóa bớt bộ lọc hoặc tìm kiếm từ khóa khác.
              </p>
              {hasFilters && (
                <button
                  className="mt-1 rounded-md bg-accent px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-strong"
                  onClick={clearAll}
                >
                  Xóa tất cả bộ lọc
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {result?.data.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
              <Pagination
                page={currentPage}
                totalPages={totalPages}
                onPage={(page) => setParam('page', String(page))}
              />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
