import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import {
  ArrowRight,
  BatteryCharging,
  Cable,
  Camera,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Keyboard,
  Laptop,
  Lightbulb,
  Monitor,
  Mouse,
  ShoppingBag,
  Smartphone,
  Speaker,
  Tablet,
  Watch,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import {
  useBrandControllerFindAll,
  useCategoryControllerFindAll,
  useProductControllerFindAll,
} from '../api/hooks';
import type { ProductControllerFindAllParams } from '../api/hooks';
import { ProductCard } from '../components/ProductCard';
import { pickName } from '../lib/format';

const TABS = [
  { key: 'new', label: 'Mới nhất', sortBy: 'createdAt', order: 'desc' },
  { key: 'cheap', label: 'Giá thấp', sortBy: 'price', order: 'asc' },
  { key: 'premium', label: 'Giá cao', sortBy: 'price', order: 'desc' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  'Điện thoại': Smartphone,
  Laptop,
  'Tai nghe': Headphones,
  'Đồng hồ thông minh': Watch,
  'Phụ kiện': Cable,
  'Máy tính bảng': Tablet,
  'Màn hình': Monitor,
  'Bàn phím': Keyboard,
  'Chuột': Mouse,
  Loa: Speaker,
  'Sạc dự phòng': BatteryCharging,
  Camera,
  'Thiết bị thông minh': Lightbulb,
};

function categoryIcon(name: string): LucideIcon {
  return CATEGORY_ICONS[name] ?? ShoppingBag;
}

export function HomePage() {
  const [tab, setTab] = useState<TabKey>('new');

  const activeTab = TABS.find((t) => t.key === tab)!;
  const discoverParams: ProductControllerFindAllParams = {
    page: 1,
    limit: 12,
    sortBy: activeTab.sortBy,
    order: activeTab.order,
  };

  const newestQuery = useProductControllerFindAll(
    { page: 1, limit: 6, sortBy: 'createdAt', order: 'desc' },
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

  const newest = newestQuery.data?.data ?? [];
  const products = discoverQuery.data?.data ?? [];
  const total = discoverQuery.data?.total ?? 0;
  const brandCount = brandQuery.data?.length ?? 0;
  const categoryCount = categoryQuery.data?.length ?? 0;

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

  const discounted = newest.filter((p) => p.virtualPrice < p.basePrice);
  const dealProducts =
    discounted.length >= 4 ? discounted.slice(0, 6) : newest.slice(0, 6);

  return (
    <div>
      <BannerCarousel
        total={total}
        brandCount={brandCount}
        categoryCount={categoryCount}
        dealCount={dealProducts.length}
      />

      <div className="mx-auto w-full max-w-7xl px-4">
        {/* deals of the day */}
        <section className="mt-6 overflow-hidden rounded-xl bg-white shadow-[var(--shadow-card)]">
          <header className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#b31217] to-[#8e0f12] px-4 py-3">
            <div className="flex items-center gap-2 text-white">
              <Zap size={20} fill="currentColor" aria-hidden />
              <span className="text-base font-bold uppercase tracking-wide">
                Ưu đãi trong ngày
              </span>
            </div>
            <Link
              to="/products"
              className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-white/90 transition-colors hover:text-white"
            >
              Xem tất cả <ArrowRight size={13} aria-hidden />
            </Link>
          </header>
          <div className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 md:grid-cols-6">
            {newestQuery.isPending
              ? Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="animate-pulse" aria-hidden>
                    <div className="aspect-square rounded-md bg-paper-emit" />
                    <div className="mt-2 h-3 w-4/5 rounded bg-paper-emit" />
                    <div className="mt-2 h-4 w-1/2 rounded bg-paper-emit" />
                  </div>
                ))
              : dealProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
          </div>
        </section>

        {/* categories */}
        <section className="mt-6 rounded-xl bg-white p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="section-title">Danh mục</h2>
            <Link
              to="/products"
              className="inline-flex items-center gap-1 text-xs font-medium text-ink-soft transition-colors hover:text-accent"
            >
              Xem tất cả <ArrowRight size={13} aria-hidden />
            </Link>
          </div>
          <div className="mt-4 flex snap-x gap-2 overflow-x-auto pb-1">
            {uniqueCategories.map((category) => {
              const Icon = categoryIcon(pickName(category.translations) ?? '');
              return (
                <Link
                  key={category.id}
                  to={`/products?categoryId=${category.id}`}
                  className="flex shrink-0 snap-start items-center gap-2 rounded-lg border border-line bg-paper px-3 py-2 transition-colors hover:border-accent hover:bg-accent-soft"
                >
                  <Icon
                    size={16}
                    strokeWidth={1.8}
                    className="text-accent"
                    aria-hidden
                  />
                  <span className="whitespace-nowrap text-xs font-medium text-ink">
                    {pickName(category.translations) ?? `Danh mục ${category.id}`}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* brands */}
        <section className="mt-6 rounded-xl bg-white p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="section-title">Thương hiệu</h2>
            <Link
              to="/products"
              className="inline-flex items-center gap-1 text-xs font-medium text-ink-soft transition-colors hover:text-accent"
            >
              Xem tất cả <ArrowRight size={13} aria-hidden />
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {brandQuery.data?.map((brand) => (
              <Link
                key={brand.id}
                to={`/products?brandId=${brand.id}`}
                className="group flex min-h-20 items-center justify-center rounded-lg border border-line px-4 py-5 text-center transition-colors hover:border-accent hover:bg-accent-soft"
              >
                <span className="text-base font-bold text-ink transition-colors group-hover:text-accent">
                  {pickName(brand.translations) ?? `Brand ${brand.id}`}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* suggestions */}
        <section className="mt-6 rounded-xl bg-white shadow-[var(--shadow-card)]">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
            <h2 className="section-title">Gợi ý cho bạn</h2>
            <div
              className="flex gap-2"
              role="tablist"
              aria-label="Cách sắp xếp gợi ý"
            >
              {TABS.map((t) => (
                <button
                  key={t.key}
                  role="tab"
                  aria-selected={tab === t.key}
                  className={clsx(
                    'rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                    tab === t.key
                      ? 'bg-accent text-white'
                      : 'bg-paper-emit text-ink-soft hover:text-accent',
                  )}
                  onClick={() => setTab(t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </header>

          {discoverQuery.isPending ? (
            <div className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
              {Array.from({ length: 12 }, (_, i) => (
                <div key={i} className="animate-pulse" aria-hidden>
                  <div className="aspect-square rounded-md bg-paper-emit" />
                  <div className="mt-2 h-3 w-4/5 rounded bg-paper-emit" />
                  <div className="mt-2 h-4 w-1/2 rounded bg-paper-emit" />
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-ink-soft">
              Chưa có sản phẩm.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          <div className="border-t border-line p-4 text-center">
            <Link to="/products" className="btn btn--ghost">
              Xem toàn bộ sản phẩm <ArrowRight size={15} aria-hidden />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

/** Banner carousel toàn màn hình — ảnh chạy lướt, dừng khi hover. */
function BannerCarousel({
  total,
  brandCount,
  categoryCount,
  dealCount,
}: {
  total: number;
  brandCount: number;
  categoryCount: number;
  dealCount: number;
}) {
  const slides = useMemo(
    () => [
      {
        key: 'hero',
        label: 'Mua sắm trực tuyến',
        title: 'Sàn công nghệ — tuyển chọn kỹ.',
        body: `${total} sản phẩm chính hãng từ ${brandCount} thương hiệu`,
        to: '/products',
        cta: 'Xem sản phẩm',
        background:
          'radial-gradient(1000px 520px at 78% -10%, rgba(191,155,48,0.35), transparent 55%),' +
          'radial-gradient(820px 600px at 105% 100%, rgba(179,18,23,0.55), transparent 60%),' +
          'linear-gradient(150deg, #2a211a 0%, #15110d 100%)',
      },
      {
        key: 'deal',
        label: 'Ưu đãi trong ngày',
        title: `Hôm nay có ${dealCount} sản phẩm giảm giá.`,
        body: 'Giá ưu đãi đã được chọn sẵn từ cửa hàng',
        to: '/products?sortBy=price&order=asc',
        cta: 'Khám phá ưu đãi',
        background:
          'radial-gradient(1000px 520px at 20% -10%, rgba(191,155,48,0.30), transparent 55%),' +
          'radial-gradient(820px 620px at 0% 110%, rgba(179,18,23,0.5), transparent 60%),' +
          'linear-gradient(150deg, #20151a 0%, #160d10 100%)',
      },
      {
        key: 'category',
        label: 'Danh mục đa dạng',
        title: `${categoryCount} danh mục — từ điện thoại đến phụ kiện.`,
        body: 'Laptop, tai nghe, đồng hồ thông minh và hơn thế nữa',
        to: '/products',
        cta: 'Duyệt danh mục',
        background:
          'radial-gradient(1000px 520px at 80% 110%, rgba(191,155,48,0.28), transparent 55%),' +
          'radial-gradient(820px 600px at 10% -10%, rgba(179,18,23,0.45), transparent 60%),' +
          'linear-gradient(150deg, #1c1a15 0%, #100f0c 100%)',
      },
    ],
    [total, brandCount, categoryCount, dealCount],
  );

  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setCurrent((c) => (c + 1) % slides.length);
    }, 5000);
    return () => clearInterval(id);
  }, [paused, slides.length]);

  const go = (i: number) => setCurrent((i + slides.length) % slides.length);

  return (
    <section
      className="relative w-full overflow-hidden"
      aria-roledescription="carousel"
      aria-label="Banner khuyến mãi"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative h-[300px] sm:h-[380px] lg:h-[460px]">
        {slides.map((slide, i) => (
          <div
            key={slide.key}
            className={clsx(
              'absolute inset-0 transition-opacity duration-700',
              i === current ? 'opacity-100' : 'opacity-0',
            )}
            style={{ backgroundImage: slide.background }}
            aria-hidden={i !== current}
          >
            <div className="mx-auto flex h-full w-full max-w-7xl items-center px-4 lg:px-8">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
                  {slide.label}
                </p>
                <h2 className="mt-4 font-display text-4xl font-bold leading-[1.08] text-white sm:text-5xl lg:text-6xl">
                  {slide.title}
                </h2>
                <p className="mt-4 max-w-md text-sm leading-relaxed text-white/70 sm:text-base">
                  {slide.body}
                </p>
                <Link
                  to={slide.to}
                  className="mt-8 inline-flex items-center gap-2 rounded-md bg-white/10 px-6 py-2.5 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-gold hover:text-white"
                >
                  {slide.cta} <ArrowRight size={15} aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* arrows */}
      <button
        type="button"
        onClick={() => go(current - 1)}
        className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/25"
        aria-label="Banner trước"
      >
        <ChevronLeft size={20} aria-hidden />
      </button>
      <button
        type="button"
        onClick={() => go(current + 1)}
        className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/25"
        aria-label="Banner sau"
      >
        <ChevronRight size={20} aria-hidden />
      </button>

      {/* dots */}
      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2">
        {slides.map((slide, i) => (
          <button
            key={slide.key}
            type="button"
            onClick={() => go(i)}
            className={clsx(
              'h-1.5 rounded-full transition-all',
              i === current ? 'w-6 bg-gold' : 'w-1.5 bg-white/40 hover:bg-white/70',
            )}
            aria-label={`Banner ${i + 1}`}
          />
        ))}
      </div>
    </section>
  );
}
