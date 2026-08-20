import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  useBrandControllerFindAll,
  useCategoryControllerFindAll,
  useProductControllerFindAll,
} from '../api/hooks';
import type { ProductControllerFindAllParams } from '../api/hooks';
import { Pagination } from '../components/Pagination';
import { ProductCard } from '../components/ProductCard';
import { Dropdown, DropdownItem } from '../components/ui/Dropdown';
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
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') ?? '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') ?? '');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  useEffect(() => {
    setKeyword(searchParams.get('keyword') ?? '');
    setMinPrice(searchParams.get('minPrice') ?? '');
    setMaxPrice(searchParams.get('maxPrice') ?? '');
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
    const min = searchParams.get('minPrice');
    const max = searchParams.get('maxPrice');
    const kw = searchParams.get('keyword');
    if (brandId) p.brandId = Number(brandId);
    if (categoryId) p.categoryId = Number(categoryId);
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

  // bỏ danh mục trùng tên — data demo có nhiều bản sao, không trưng hết ra
  const uniqueCategories = useMemo(() => {
    const seen = new Set<string>();
    return (categoryQuery.data ?? []).filter((c) => {
      const name = pickName(c.translations) ?? `Danh mục ${c.id}`;
      if (seen.has(name)) return false;
      seen.add(name);
      return true;
    });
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

      <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h1 className="page-title">{categoryName ?? 'Sản phẩm'}</h1>
        <span className="text-sm text-ink-soft">
          {result ? `${result.total} mục` : 'đang tải…'}
        </span>
      </div>

      <div className="mt-6 grid grid-cols-1 items-start gap-4 lg:grid-cols-[230px_1fr]">
        {/* nút mở bộ lọc (mobile) */}
        <button
          type="button"
          className="btn btn--ghost lg:hidden"
          onClick={() => setMobileFilterOpen((v) => !v)}
          aria-expanded={mobileFilterOpen}
        >
          <SlidersHorizontal size={15} aria-hidden />
          {mobileFilterOpen ? 'Đóng bộ lọc' : 'Bộ lọc'}
          {hasFilters && (
            <span className="tnum ml-1 rounded-sm bg-accent px-1.5 py-0.5 text-[10px] font-bold text-white">
              {[searchParams.get('brandId'), searchParams.get('categoryId'), searchParams.get('minPrice'), searchParams.get('maxPrice'), searchParams.get('keyword')].filter(Boolean).length}
            </span>
          )}
        </button>

        {/* filter rail */}
        <aside
          className={clsx(
            'min-w-0 rounded-lg bg-white p-4 shadow-[var(--shadow-card)] lg:sticky lg:top-32 lg:max-h-[calc(100svh-9rem)] lg:overflow-y-auto',
            mobileFilterOpen ? 'block' : 'hidden lg:block',
          )}
        >
          <FilterGroup title="Danh mục">
            <Dropdown
              align="left"
              className="w-full"
              trigger={({ open, toggle }) => (
                <button
                  type="button"
                  onClick={toggle}
                  aria-expanded={open}
                  aria-haspopup="menu"
                  className={clsx(
                    'flex w-full items-center justify-between gap-2 rounded-md border bg-white px-3 py-2 text-sm transition-colors',
                    open ? 'border-accent' : 'border-line-strong hover:border-accent',
                  )}
                >
                  <span
                    className={clsx(
                      'truncate',
                      categoryId ? 'font-medium text-ink' : 'text-ink-soft',
                    )}
                  >
                    {categoryName ?? 'Tất cả danh mục'}
                  </span>
                  <ChevronDown
                    size={14}
                    className={clsx(
                      'flex-shrink-0 text-ink-soft transition-transform',
                      open && 'rotate-180',
                    )}
                    aria-hidden
                  />
                </button>
              )}
            >
              {({ close }) => (
                <div className="max-h-72 overflow-y-auto">
                  <DropdownItem
                    onClick={() => {
                      setParam('categoryId', null);
                      close();
                    }}
                    className={!categoryId ? 'font-semibold text-accent' : undefined}
                  >
                    Tất cả
                  </DropdownItem>
                  {uniqueCategories.map((category) => {
                    const active = String(category.id) === categoryId;
                    return (
                      <DropdownItem
                        key={category.id}
                        icon={
                          active ? (
                            <Check size={15} className="text-accent" aria-hidden />
                          ) : undefined
                        }
                        onClick={() => {
                          setParam('categoryId', active ? null : String(category.id));
                          close();
                        }}
                        className={active ? 'font-semibold text-accent' : undefined}
                      >
                        {pickName(category.translations) ?? `Danh mục ${category.id}`}
                      </DropdownItem>
                    );
                  })}
                </div>
              )}
            </Dropdown>
          </FilterGroup>

          <FilterGroup title="Thương hiệu">
            {brandQuery.data?.map((brand) => {
              const active = String(brand.id) === brandId;
              return (
                <FilterOption
                  key={brand.id}
                  label={pickName(brand.translations) ?? `Brand ${brand.id}`}
                  active={active}
                  onClick={() => setParam('brandId', active ? null : String(brand.id))}
                />
              );
            })}
          </FilterGroup>

          <FilterGroup title="Khoảng giá">
            <div className="flex w-full items-center gap-2">
              <input
                className="input min-w-0 flex-1"
                type="number"
                min={0}
                placeholder="Tối thiểu"
                aria-label="Giá tối thiểu"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
              />
              <span className="text-ink-soft">–</span>
              <input
                className="input min-w-0 flex-1"
                type="number"
                min={0}
                placeholder="Tối đa"
                aria-label="Giá tối đa"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
              />
            </div>
            <button
              className="btn btn--ghost btn--sm mt-3 w-full"
              onClick={() => {
                const next = new URLSearchParams(searchParams);
                if (minPrice.trim()) next.set('minPrice', minPrice.trim());
                else next.delete('minPrice');
                if (maxPrice.trim()) next.set('maxPrice', maxPrice.trim());
                else next.delete('maxPrice');
                next.delete('page');
                setSearchParams(next);
              }}
            >
              Áp dụng
            </button>
          </FilterGroup>

          {hasFilters && (
            <button
              className="mt-4 w-full text-center text-xs font-semibold text-accent transition-opacity hover:opacity-80"
              onClick={clearAll}
            >
              Xóa tất cả bộ lọc
            </button>
          )}
        </aside>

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

function FilterGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-t border-line py-4 first:border-t-0 first:pt-0">
      <h2 className="text-sm font-bold text-ink">{title}</h2>
      <div className="mt-2 flex flex-col">{children}</div>
    </div>
  );
}

function FilterOption({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={clsx(
        'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-paper-emit',
        active ? 'font-semibold text-accent' : 'text-ink-soft hover:text-ink',
      )}
      aria-pressed={active}
      onClick={onClick}
    >
      <span
        className={clsx(
          'grid h-4 w-4 flex-shrink-0 place-items-center rounded-full border',
          active ? 'border-accent' : 'border-line-strong',
        )}
      >
        {active && <span className="h-2 w-2 rounded-full bg-accent" />}
      </span>
      <span className="truncate">{label}</span>
    </button>
  );
}
