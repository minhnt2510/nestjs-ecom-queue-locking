import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowRight, ImageIcon, Search } from 'lucide-react';
import {
  useBrandControllerFindAll,
  useCategoryControllerFindAll,
  useProductControllerFindAll,
} from '../api/hooks';
import type { ProductControllerFindAllParams } from '../api/hooks';
import { Button } from '../components/ui/Button';
import { ProductCard } from '../components/ProductCard';
import { pickName } from '../lib/format';

const TRENDING_KEYWORDS = ['samsung', 'iphone', 'tai nghe', 'laptop', 'đồng hồ'];

const TABS = [
  { key: 'new', label: 'mới nhất', sortBy: 'createdAt', order: 'desc' },
  { key: 'cheap', label: 'giá thấp', sortBy: 'price', order: 'asc' },
  { key: 'premium', label: 'giá cao', sortBy: 'price', order: 'desc' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

export function HomePage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabKey>('new');
  const [keyword, setKeyword] = useState('');

  const activeTab = TABS.find((t) => t.key === tab)!;
  const discoverParams: ProductControllerFindAllParams = {
    page: 1,
    limit: 8,
    sortBy: activeTab.sortBy,
    order: activeTab.order,
  };

  const featuredQuery = useProductControllerFindAll(
    { page: 1, limit: 1, sortBy: 'createdAt', order: 'desc' },
    { query: { select: (res) => res.data } },
  );
  const discoverQuery = useProductControllerFindAll(discoverParams, {
    query: { select: (res) => res.data },
  });
  const brandQuery = useBrandControllerFindAll({
    query: { select: (res) => res.data },
  });
  const categoryQuery = useCategoryControllerFindAll({
    query: { select: (res) => res.data },
  });

  const featured = featuredQuery.data?.data[0];
  const products = discoverQuery.data?.data ?? [];

  return (
    <div>
      <header className="blueprint hairline-b relative">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 px-6 py-20 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <p className="eyebrow">atelier — cửa hàng công nghệ</p>
            <h1 className="display mt-6">
              thiết bị <em>đáng giá</em>,
              <br />
              tuyển chọn kỹ lưỡng
            </h1>
            <p className="lede mt-6">
              {discoverQuery.data
                ? `${discoverQuery.data.total} sản phẩm chính hãng từ ${brandQuery.data?.length ?? 0} thương hiệu, giao trong ngày.`
                : 'sản phẩm chính hãng, giá minh bạch, giao trong ngày.'}
            </p>

            <form
              className="mt-10 flex items-stretch gap-2"
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                const q = keyword.trim();
                navigate(q ? `/products?keyword=${encodeURIComponent(q)}` : '/products');
              }}
            >
              <div className="relative flex-1">
                <Search
                  size={18}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft"
                  aria-hidden
                />
                <input
                  className="input pl-11"
                  placeholder="tìm điện thoại, laptop, tai nghe…"
                  aria-label="tìm kiếm sản phẩm"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                />
              </div>
              <Button type="submit">tìm</Button>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="eyebrow">từ khóa nóng</span>
              {TRENDING_KEYWORDS.map((kw) => (
                <Link
                  key={kw}
                  to={`/products?keyword=${encodeURIComponent(kw)}`}
                  className="badge hover:text-accent"
                >
                  {kw}
                </Link>
              ))}
            </div>
          </div>

          <div className="mx-auto w-full max-w-sm lg:max-w-none">
            <p className="eyebrow mb-4">sản phẩm mới nhất</p>
            {featured ? (
              <ProductCard product={featured} />
            ) : (
              <div className="card-hairline flex aspect-square items-center justify-center">
                <span className="text-sm text-ink-soft">đang tải…</span>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl px-6">
        <section className="mt-20" aria-labelledby="danh-muc">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <p className="eyebrow">duyệt nhanh</p>
              <h2 id="danh-muc" className="mt-3 font-display text-2xl">
                danh mục
              </h2>
            </div>
            <Link
              to="/products"
              className="eyebrow inline-flex items-center gap-2 text-accent"
            >
              xem tất cả <ArrowRight size={14} aria-hidden />
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {categoryQuery.data?.map((category) => (
              <Link
                key={category.id}
                to={`/products?categoryId=${category.id}`}
                className="card-hairline card-lift flex flex-col items-center gap-4 p-6 text-center"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-paper-emit">
                  <ImageIcon size={22} className="text-ink-soft" aria-hidden />
                </span>
                <span className="font-display text-base leading-snug">
                  {pickName(category.translations) ?? `danh mục ${category.id}`}
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-20" aria-labelledby="thuong-hieu">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <p className="eyebrow">chính hãng</p>
              <h2 id="thuong-hieu" className="mt-3 font-display text-2xl">
                thương hiệu
              </h2>
            </div>
            <Link
              to="/products"
              className="eyebrow inline-flex items-center gap-2 text-accent"
            >
              xem tất cả <ArrowRight size={14} aria-hidden />
            </Link>
          </div>
          <div className="hairline-t mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
            {brandQuery.data?.map((brand, i) => (
              <Link
                key={brand.id}
                to={`/products?brandId=${brand.id}`}
                className={clsx(
                  'flex items-center justify-center p-6 font-display text-lg transition-colors hover:text-accent',
                  i % 2 === 1 && 'hairline-l',
                  i > 1 && 'hairline-t sm:border-t-0',
                  i > 1 && 'lg:hairline-t',
                )}
              >
                {pickName(brand.translations) ?? `brand ${brand.id}`}
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-20 pb-16" aria-labelledby="goi-y">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="eyebrow">mỗi ngày</p>
              <h2 id="goi-y" className="mt-3 font-display text-2xl">
                gợi ý hôm nay
              </h2>
            </div>
            <div
              className="flex flex-wrap gap-2"
              role="tablist"
              aria-label="cách sắp xếp gợi ý"
            >
              {TABS.map((t) => (
                <button
                  key={t.key}
                  role="tab"
                  aria-selected={tab === t.key}
                  className={clsx(
                    'btn btn--sm',
                    tab === t.key ? 'btn--primary' : 'btn--ghost',
                  )}
                  onClick={() => setTab(t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {discoverQuery.isPending ? (
            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }, (_, i) => (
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
          ) : products.length === 0 ? (
            <p className="mt-8 text-sm text-ink-soft">chưa có sản phẩm.</p>
          ) : (
            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          <div className="mt-10 text-center">
            <Link to="/products">
              <Button variant="ghost">khám phá toàn bộ sản phẩm</Button>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
