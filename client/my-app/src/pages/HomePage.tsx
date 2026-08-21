import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useEffect } from 'react';
import {
  useBrandControllerFindAll,
  useCategoryControllerFindAll,
  useProductControllerFindAll,
} from '../api/hooks';
import type { ProductControllerFindAllParams } from '../api/hooks';
import { ProductCard } from '../components/ProductCard';
import { QuickActions } from '../components/home/QuickActions';
import { HomeBannerAds } from '../components/home/HomeBannerAds';
import { HomeCategories } from '../components/home/HomeCategories';
import { HomeFlashSale } from '../components/home/HomeFlashSale';
import { HomeTopSearches } from '../components/home/HomeTopSearches';
import { HomeBrandGrid } from '../components/home/HomeBrandGrid';
import { HomePromoSection } from '../components/home/HomePromoSection';
import { HomeSuggestionTabs, type SuggestionTabKey } from '../components/home/HomeSuggestionTabs';

const TAB_PARAMS: Record<SuggestionTabKey, Omit<ProductControllerFindAllParams, 'page' | 'limit'>> = {
  new: { sortBy: 'createdAt', order: 'desc' },
  cheap: { sortBy: 'price', order: 'asc' },
  premium: { sortBy: 'price', order: 'desc' },
  mall: { sortBy: 'createdAt', order: 'desc' },
};

export function HomePage() {
  const [tab, setTab] = useState<SuggestionTabKey>('new');

  const discoverQuery = useProductControllerFindAll(
    { page: 1, limit: 20, ...TAB_PARAMS[tab] },
    { query: { select: (res) => res.data } },
  );
  const flashQuery = useProductControllerFindAll(
    { page: 1, limit: 10, sortBy: 'price', order: 'asc' },
    { query: { select: (res) => res.data } },
  );
  const brandQuery = useBrandControllerFindAll({
    query: { select: (res) => res.data },
  });
  const categoryQuery = useCategoryControllerFindAll({
    query: { select: (res) => res.data },
  });

  const total = discoverQuery.data?.total ?? 0;
  const brandCount = brandQuery.data?.length ?? 0;
  const categoryCount = categoryQuery.data?.length ?? 0;
  const flashProducts = flashQuery.data?.data ?? [];
  const products = discoverQuery.data?.data ?? [];

  const parentCategories = useMemo(
    () => (categoryQuery.data ?? []).filter((c) => !c.parentCategoryId),
    [categoryQuery.data],
  );

  return (
    <div className="min-h-screen bg-body-bg">
      {/* ─── Hero Banner Carousel ─── */}
      <BannerCarousel total={total} brandCount={brandCount} categoryCount={categoryCount} />

      {/* ─── Nội dung chính ─── */}
      <div className="mx-auto w-full max-w-7xl px-2 sm:px-4 md:px-6 space-y-0">

        {/* Quick Actions */}
        <QuickActions />

        {/* Banner quảng cáo nhỏ */}
        <HomeBannerAds />

        {/* Khuyến mãi */}
        <HomePromoSection />

        {/* Danh mục */}
        <HomeCategories categories={parentCategories} />

        {/* Flash Sale */}
        <HomeFlashSale products={flashProducts} isPending={flashQuery.isPending} />

        {/* Top Searches + Brand side by side */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          <div className="md:col-span-2">
            <HomeTopSearches />
          </div>
          <div>
            <HomeBrandGrid brands={brandQuery.data ?? []} />
          </div>
        </div>

        {/* ─── Gợi ý sản phẩm ─── */}
        <HomeSuggestionTabs active={tab} onChange={setTab} />

        <div className="bg-white rounded-b-xl border border-t-0 border-line/50 shadow-sm">
          {discoverQuery.isPending ? (
            <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {Array.from({ length: 10 }, (_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="aspect-square rounded-md bg-paper-emit" />
                  <div className="mt-2 h-3 w-4/5 rounded bg-paper-emit" />
                  <div className="mt-1.5 h-4 w-1/2 rounded bg-paper-emit" />
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-ink-soft">
              Chưa có sản phẩm.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-0 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 divide-x divide-y divide-line/40">
              {products.map((product) => (
                <div key={product.id} className="p-2">
                  <ProductCard product={product} />
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-line/60 p-4 text-center">
            <Link
              to="/products"
              className="inline-flex items-center gap-2 border border-accent text-accent hover:bg-accent hover:text-white transition-colors rounded-sm px-8 py-2.5 text-sm font-semibold"
            >
              Xem thêm <ArrowRight size={15} />
            </Link>
          </div>
        </div>

        {/* Footer SEO text block */}
        <div className="mt-6 bg-white rounded-xl border border-line/50 shadow-sm p-6 text-center pb-12">
          <h2 className="text-base font-bold text-ink mb-2">
            MUA SẮM TRỰC TUYẾN – GÌ CŨNG CÓ
          </h2>
          <p className="text-xs text-ink-soft leading-relaxed max-w-2xl mx-auto">
            Khám phá hàng ngàn sản phẩm từ hàng trăm thương hiệu uy tín.
            Giá tốt nhất, giao hàng nhanh, bảo đảm hoàn tiền nếu không hài lòng.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   BannerCarousel — full-width hero
═══════════════════════════════════════════════════════ */
function BannerCarousel({
  total,
  brandCount,
  categoryCount,
}: {
  total: number;
  brandCount: number;
  categoryCount: number;
}) {
  const slides = useMemo(
    () => [
      {
        key: 'hero',
        label: 'Mua sắm trực tuyến',
        title: 'Sàn thương mại — tuyển chọn kỹ.',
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
        label: 'Flash Sale mỗi ngày',
        title: 'Giá sốc — Flash Sale 12:00 & 21:00.',
        body: 'Giảm đến 90%, số lượng có hạn — mua ngay kẻo hết',
        to: '/products?sortBy=price&order=asc',
        cta: 'Săn Flash Sale',
        background:
          'radial-gradient(1000px 520px at 20% -10%, rgba(179,18,23,0.30), transparent 55%),' +
          'radial-gradient(820px 620px at 0% 110%, rgba(179,18,23,0.5), transparent 60%),' +
          'linear-gradient(150deg, #20151a 0%, #160d10 100%)',
      },
      {
        key: 'category',
        label: 'Danh mục đa dạng',
        title: `${categoryCount} danh mục — từ thời trang đến điện tử.`,
        body: 'Áo quần, túi xách, điện thoại, mỹ phẩm và hơn thế nữa',
        to: '/products',
        cta: 'Duyệt danh mục',
        background:
          'radial-gradient(1000px 520px at 80% 110%, rgba(191,155,48,0.28), transparent 55%),' +
          'radial-gradient(820px 600px at 10% -10%, rgba(179,18,23,0.45), transparent 60%),' +
          'linear-gradient(150deg, #1c1a15 0%, #100f0c 100%)',
      },
    ],
    [total, brandCount, categoryCount],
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
      <div className="relative h-[260px] sm:h-[340px] lg:h-[420px]">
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
                <h2 className="mt-3 font-display text-3xl font-bold leading-[1.1] text-white sm:text-4xl lg:text-5xl">
                  {slide.title}
                </h2>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-white/70 sm:text-base">
                  {slide.body}
                </p>
                <Link
                  to={slide.to}
                  className="mt-6 inline-flex items-center gap-2 rounded-sm bg-accent px-6 py-2.5 text-sm font-semibold text-white hover:bg-accent-strong transition-colors"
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
        className="absolute left-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/20 text-white backdrop-blur-sm hover:bg-black/40 transition-colors"
        aria-label="Banner trước"
      >
        <ChevronLeft size={18} aria-hidden />
      </button>
      <button
        type="button"
        onClick={() => go(current + 1)}
        className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/20 text-white backdrop-blur-sm hover:bg-black/40 transition-colors"
        aria-label="Banner sau"
      >
        <ChevronRight size={18} aria-hidden />
      </button>

      {/* dots */}
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
        {slides.map((slide, i) => (
          <button
            key={slide.key}
            type="button"
            onClick={() => go(i)}
            className={clsx(
              'h-1.5 rounded-full transition-all',
              i === current ? 'w-5 bg-accent' : 'w-1.5 bg-white/40 hover:bg-white/70',
            )}
            aria-label={`Banner ${i + 1}`}
          />
        ))}
      </div>
    </section>
  );
}
