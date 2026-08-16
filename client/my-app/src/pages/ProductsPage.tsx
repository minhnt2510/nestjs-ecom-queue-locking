import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight, ImageIcon, Search } from 'lucide-react';
import {
  useBrandControllerFindAll,
  useCategoryControllerFindAll,
  useProductControllerFindAll,
} from '../api/hooks';
import type { ProductControllerFindAllParams } from '../api/hooks';
import { Button } from '../components/ui/Button';
import { Pagination } from '../components/Pagination';
import { ProductCard } from '../components/ProductCard';
import { pickName } from '../lib/format';

const PAGE_SIZE = 12;

const SORTS = [
  { key: 'new', label: 'mới nhất', sortBy: 'createdAt', order: 'desc' },
  { key: 'cheap', label: 'giá thấp → cao', sortBy: 'price', order: 'asc' },
  { key: 'expensive', label: 'giá cao → thấp', sortBy: 'price', order: 'desc' },
] as const;

type SortKey = (typeof SORTS)[number]['key'];

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [keyword, setKeyword] = useState(searchParams.get('keyword') ?? '');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') ?? '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') ?? '');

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
    ? pickName(activeCategory.translations) ?? `danh mục ${activeCategory.id}`
    : undefined;
  const sortKey: SortKey =
    params.sortBy === 'price'
      ? params.order === 'asc'
        ? 'cheap'
        : 'expensive'
      : 'new';
  const hasFilters =
    !!searchParams.get('keyword') ||
    !!brandId ||
    !!searchParams.get('minPrice') ||
    !!searchParams.get('maxPrice');

  const clearAll = () => setSearchParams(new URLSearchParams());

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-16">
      <header className="reveal">
        <nav
          className="eyebrow flex flex-wrap items-center gap-2"
          aria-label="breadcrumb"
        >
          <Link to="/" className="transition-colors hover:text-accent">
            trang chủ
          </Link>
          <span aria-hidden>/</span>
          <Link
            to="/products"
            className={clsx(
              'transition-colors hover:text-accent',
              !categoryName && 'text-accent',
            )}
          >
            cửa hàng
          </Link>
          {categoryName && (
            <>
              <span aria-hidden>/</span>
              <span className="text-accent">{categoryName}</span>
            </>
          )}
        </nav>
        <h1 className="display mt-6">
          {categoryName ?? 'tất cả sản phẩm'}
          {searchParams.get('keyword') && (
            <>
              {' '}
              <em>“{searchParams.get('keyword')}”</em>
            </>
          )}
        </h1>
        <p className="lede mt-6">
          {result
            ? `${result.total} sản phẩm — trang ${currentPage}/${totalPages}`
            : 'đang tải…'}
        </p>
      </header>

      <nav className="mt-10" aria-label="danh mục con">
        <div className="flex flex-wrap gap-2">
          <button
            className={clsx(
              'btn btn--sm',
              !categoryId ? 'btn--primary' : 'btn--ghost',
            )}
            onClick={() => setParam('categoryId', null)}
          >
            tất cả
          </button>
          {categoryQuery.data?.map((category) => {
            const active = String(category.id) === categoryId;
            return (
              <button
                key={category.id}
                className={clsx('btn btn--sm', active ? 'btn--primary' : 'btn--ghost')}
                onClick={() => setParam('categoryId', String(category.id))}
              >
                {pickName(category.translations) ?? `danh mục ${category.id}`}
              </button>
            );
          })}
        </div>
      </nav>

      <div className="mt-10 grid grid-cols-1 items-start gap-10 lg:grid-cols-[240px_1fr]">
        <aside className="card-hairline p-6 lg:sticky lg:top-24">
          <p className="eyebrow">bộ lọc</p>

          <div className="mt-6">
            <span className="field-label">thương hiệu</span>
            <ul className="mt-3 flex flex-col gap-1">
              <li>
                <FilterOption
                  label="tất cả"
                  active={!brandId}
                  onClick={() => setParam('brandId', null)}
                />
              </li>
              {brandQuery.data?.map((brand) => {
                const active = String(brand.id) === brandId;
                return (
                  <li key={brand.id}>
                    <FilterOption
                      label={pickName(brand.translations) ?? `brand ${brand.id}`}
                      active={active}
                      onClick={() => setParam('brandId', active ? null : String(brand.id))}
                    />
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-6 hairline-t pt-6">
            <span className="field-label">khoảng giá</span>
            <div className="mt-3 flex items-center gap-2">
              <input
                className="input"
                type="number"
                min={0}
                placeholder="tối thiểu"
                aria-label="giá tối thiểu"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
              />
              <span className="text-ink-soft">–</span>
              <input
                className="input"
                type="number"
                min={0}
                placeholder="tối đa"
                aria-label="giá tối đa"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
              />
            </div>
            <Button
              variant="ghost"
              wide
              className="mt-3"
              onClick={() => {
                setParam('minPrice', minPrice || null);
                setParam('maxPrice', maxPrice || null);
              }}
            >
              áp dụng
            </Button>
          </div>

          {hasFilters && (
            <Button variant="ghost" wide className="mt-6" onClick={clearAll}>
              xóa tất cả bộ lọc
            </Button>
          )}
        </aside>

        <section>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2" role="group" aria-label="sắp xếp">
              {SORTS.map((s) => (
                <button
                  key={s.key}
                  className={clsx(
                    'btn btn--sm',
                    sortKey === s.key ? 'btn--primary' : 'btn--ghost',
                  )}
                  onClick={() => {
                    setParam('sortBy', s.sortBy);
                    setParam('order', s.order);
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="eyebrow">
                trang {currentPage}/{totalPages}
              </span>
              <button
                className="btn btn--ghost btn--icon"
                disabled={currentPage <= 1}
                onClick={() => setParam('page', String(currentPage - 1))}
                aria-label="trang trước"
              >
                <ChevronLeft size={14} aria-hidden />
              </button>
              <button
                className="btn btn--ghost btn--icon"
                disabled={currentPage >= totalPages}
                onClick={() => setParam('page', String(currentPage + 1))}
                aria-label="trang sau"
              >
                <ChevronRight size={14} aria-hidden />
              </button>
            </div>
          </div>

          <form
            className="mt-6 flex items-stretch gap-2"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              setParam('keyword', keyword.trim() || null);
            }}
          >
            <div className="relative flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft"
                aria-hidden
              />
              <input
                className="input pl-10"
                placeholder="tìm kiếm trong danh mục…"
                aria-label="tìm kiếm trong danh mục"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
            </div>
            <Button type="submit">tìm</Button>
          </form>

          {productQuery.isPending ? (
            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: PAGE_SIZE }, (_, i) => (
                <div
                  key={i}
                  className="card-hairline animate-pulse overflow-hidden"
                  aria-hidden
                >
                  <div className="aspect-square bg-paper-emit" />
                  <div className="space-y-2 p-4">
                    <div className="h-3 w-2/3 rounded bg-paper-emit" />
                    <div className="h-4 w-4/5 rounded bg-paper-emit" />
                  </div>
                </div>
              ))}
            </div>
          ) : result && result.data.length === 0 ? (
            <div className="card-hairline mt-8 flex flex-col items-center gap-4 px-6 py-20 text-center">
              <ImageIcon size={32} className="text-ink-soft" aria-hidden />
              <p className="text-lg font-medium">không tìm thấy sản phẩm</p>
              <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
                thử xóa bớt bộ lọc hoặc tìm kiếm từ khóa khác.
              </p>
              {hasFilters && (
                <Button variant="ghost" className="mt-2" onClick={clearAll}>
                  xóa tất cả bộ lọc
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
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
        'flex w-full items-center gap-3 rounded-md px-3 py-1.5 text-left text-sm transition-colors hover:bg-paper-emit',
        active ? 'font-semibold text-accent' : 'text-ink',
      )}
      aria-pressed={active}
      onClick={onClick}
    >
      <span
        className={clsx(
          'flex h-3.5 w-3.5 flex-shrink-0 items-center justify-center rounded-full border',
          active ? 'border-accent' : 'border-line-strong',
        )}
      >
        {active && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
      </span>
      {label}
    </button>
  );
}
