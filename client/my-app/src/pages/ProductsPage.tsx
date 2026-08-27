import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Store,
  MessageCircle,
} from 'lucide-react';
import {
  useBrandControllerFindAll,
  useCategoryControllerFindAll,
  useProductControllerFindAll,
  useShopsControllerGetShop,
} from '../api/hooks';
import type {
  CategoryControllerFindAll200Item,
  ProductControllerFindAllParams,
} from '../api/hooks';
import { Pagination } from '../components/Pagination';
import { ProductCard } from '../components/ProductCard';
import { ProductFilter } from '../components/ProductFilter';
import { pickName } from '../lib/format';

const PAGE_SIZE = 12;

const SORTS = [
  { key: 'new', label: 'Mới nhất', sortBy: 'createdAt', order: 'desc' },
  { key: 'cheap', label: 'Giá: thấp đến cao', sortBy: 'price', order: 'asc' },
  { key: 'expensive', label: 'Giá: cao đến thấp', sortBy: 'price', order: 'desc' },
] as const;

type SortKey = (typeof SORTS)[number]['key'];

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [keyword, setKeyword] = useState(searchParams.get('keyword') ?? '');

  useEffect(() => {
    setKeyword(searchParams.get('keyword') ?? '');
  }, [searchParams]);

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
  
  const sellerIdStr = searchParams.get('sellerId');
  const shopQuery = useShopsControllerGetShop(Number(sellerIdStr), {
    query: { enabled: !!sellerIdStr, select: (res) => res.data },
  });
  const shop = shopQuery.data;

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
    !!searchParams.get('maxPrice');

  const clearAll = () => setSearchParams(new URLSearchParams());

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

        {shop && (
          <div className="mt-4 rounded-xl bg-white p-6 shadow-sm flex flex-col sm:flex-row items-center sm:items-start gap-6 relative overflow-hidden">
            {((shop.shopSetting as any)?.banner) && (
              <div 
                className="absolute inset-0 w-full object-cover z-0 opacity-[0.15] bg-cover bg-center" 
                style={{ backgroundImage: `url(${(shop.shopSetting as any).banner})` }} 
              />
            )}
            <div className="z-10 flex flex-col sm:flex-row items-center gap-6 w-full">
              <div className="h-24 w-24 shrink-0 rounded-full bg-paper-emit border-4 border-white shadow-sm overflow-hidden grid place-items-center relative z-10">
                {((shop.shopSetting as any)?.logo) ? (
                  <img src={(shop.shopSetting as any).logo as string} alt={(shop.shopName as string) || ''} className="h-full w-full object-cover" />
                ) : (
                  <Store size={40} className="text-ink-soft" />
                )}
              </div>
              <div className="text-center sm:text-left flex-1 relative z-10">
                <h2 className="text-2xl font-bold text-ink">{shop.shopName as string}</h2>
                {((shop.shopSetting as any)?.description) && (
                  <p className="mt-2 text-sm text-ink-soft line-clamp-2 max-w-3xl">{(shop.shopSetting as any).description}</p>
                )}
                {((shop.shopSetting as any)?.vacationMode) && (
                  <span className="mt-2 inline-block rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                    Đang tạm nghỉ
                  </span>
                )}
              </div>
              <div className="shrink-0 mt-4 sm:mt-0 relative z-10">
                 <Link
                  to={`/chat?sellerId=${shop.id}`}
                  className="flex items-center justify-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-strong"
                >
                  <MessageCircle size={16} aria-hidden />
                  Chat với người bán
                </Link>
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h1 className="page-title">{categoryName ?? 'Sản phẩm'}</h1>
        <span className="text-sm text-ink-soft">
          {result ? `${result.total} mục` : 'đang tải…'}
        </span>
      </div>

      <div className="mt-6 grid grid-cols-1 items-start gap-4 lg:grid-cols-[230px_1fr]">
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

        <section>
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

          {/* inline search */}
          <form
            className="mt-3 flex items-stretch"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              setParam('keyword', keyword.trim() || null);
            }}
          >
            <div className="relative flex-1">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft"
                aria-hidden
              />
              <input
                className="input rounded-r-none pl-9"
                placeholder="Tìm trong cửa hàng..."
                aria-label="Tìm trong cửa hàng"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn--primary rounded-l-none">
              Tìm
            </button>
          </form>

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
