import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Store, Rss, Compass } from 'lucide-react';
import {
  useBrandControllerFindAll,
  useCategoryControllerFindAll,
  useProductControllerFindAll,
} from '../../api/hooks';
import type { ProductControllerFindAllParams } from '../../api/hooks';
import { ProductCard } from '../../components/ProductCard';

/* ── new homepage sections ── */
import { CategorySidebar } from '../../components/home/CategorySidebar';
import { HeroBannerSlider } from '../../components/home/HeroBannerSlider';
import { PolicyStrip } from '../../components/home/PolicyStrip';
import { CategoryQuickAccess } from '../../components/home/CategoryQuickAccess';
import { FlashSaleSection } from '../../components/home/FlashSaleSection';
import { PromoBannerGrid } from '../../components/home/PromoBannerGrid';
import { FeaturedShopsSection } from '../../components/home/FeaturedShopsSection';
import {
  HomeSuggestionTabs,
  type SuggestionTabKey,
} from '../../components/home/HomeSuggestionTabs';
import { FeedPage } from '../feed/FeedPage';
import { ExploreSellerPage } from '../feed/ExploreSellerPage';
import clsx from 'clsx';

/* ── suggestion tab params ── */
const TAB_PARAMS: Record<
  SuggestionTabKey,
  Omit<ProductControllerFindAllParams, 'page' | 'limit'>
> = {
  new: { sortBy: 'createdAt', order: 'desc' },
  cheap: { sortBy: 'price', order: 'asc' },
  premium: { sortBy: 'price', order: 'desc' },
  mall: { sortBy: 'createdAt', order: 'desc' },
};

/* ══════════════════════════════════════════════════════════
   HomePage — redesigned e-commerce homepage with 3 tabs
══════════════════════════════════════════════════════════ */
export function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTabParam = searchParams.get('tab');
  const [mode, setMode] = useState<'STORE' | 'FEED' | 'EXPLORE'>(
    currentTabParam === 'feed'
      ? 'FEED'
      : currentTabParam === 'explore'
      ? 'EXPLORE'
      : 'STORE'
  );

  const [tab, setTab] = useState<SuggestionTabKey>('new');

  /* ── data queries ── */
  const discoverQuery = useProductControllerFindAll(
    { page: 1, limit: 20, ...TAB_PARAMS[tab] },
    { query: { enabled: mode === 'STORE', select: (res) => res.data } },
  );
  const flashQuery = useProductControllerFindAll(
    { page: 1, limit: 10, sortBy: 'price', order: 'asc' },
    { query: { enabled: mode === 'STORE', select: (res) => res.data } },
  );
  const categoryQuery = useCategoryControllerFindAll({
    query: { enabled: mode === 'STORE', select: (res) => res.data },
  });

  const flashProducts = flashQuery.data?.data ?? [];
  const products = discoverQuery.data?.data ?? [];

  const parentCategories = useMemo(
    () =>
      (categoryQuery.data ?? []).filter((c) => !c.parentCategoryId),
    [categoryQuery.data],
  );

  const handleModeChange = (newMode: 'STORE' | 'FEED' | 'EXPLORE') => {
    setMode(newMode);
    if (newMode === 'FEED') {
      setSearchParams({ tab: 'feed' });
    } else if (newMode === 'EXPLORE') {
      setSearchParams({ tab: 'explore' });
    } else {
      setSearchParams({});
    }
  };

  /* ── render ── */
  return (
    <div className="min-h-screen bg-body-bg">
      {/* ┌─────────────────────────────────────────────────┐
          │  0. Top 3-Mode Tab Switcher (Sàn Đa Người Bán)   │
          └─────────────────────────────────────────────────┘ */}
      <div className="bg-white border-b border-line/60 sticky top-0 z-30 shadow-xs">
        <div className="mx-auto max-w-7xl px-4 py-2.5 flex items-center justify-between gap-4 overflow-x-auto">
          <div className="flex items-center gap-1.5 p-1 bg-paper/80 rounded-xl border border-line/50">
            <button
              type="button"
              onClick={() => handleModeChange('STORE')}
              className={clsx(
                "flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer",
                mode === 'STORE'
                  ? "bg-accent text-white shadow-xs"
                  : "text-ink-soft hover:text-ink hover:bg-white"
              )}
            >
              <Store size={15} />
              <span>Sản Phẩm & Khuyến Mãi</span>
            </button>

            <button
              type="button"
              onClick={() => handleModeChange('FEED')}
              className={clsx(
                "flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer",
                mode === 'FEED'
                  ? "bg-accent text-white shadow-xs"
                  : "text-ink-soft hover:text-ink hover:bg-white"
              )}
            >
              <Rss size={15} />
              <span>Bảng Tin Gian Hàng (Feed)</span>
            </button>

            <button
              type="button"
              onClick={() => handleModeChange('EXPLORE')}
              className={clsx(
                "flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer",
                mode === 'EXPLORE'
                  ? "bg-accent text-white shadow-xs"
                  : "text-ink-soft hover:text-ink hover:bg-white"
              )}
            >
              <Compass size={15} />
              <span>Khám Phá Người Bán</span>
            </button>
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs text-ink-soft font-medium">
            <span>Sàn TMĐT Đa Gian Hàng</span>
            <span>•</span>
            <span className="text-accent font-semibold">Theo dõi & mua trực tiếp từ Shop</span>
          </div>
        </div>
      </div>

      {mode === 'FEED' ? (
        <FeedPage />
      ) : mode === 'EXPLORE' ? (
        <ExploreSellerPage />
      ) : (
        <>
          {/* ┌─────────────────────────────────────────────────┐
              │  1. Sidebar Danh Mục + Hero Banner Slider       │
              └─────────────────────────────────────────────────┘ */}
          <section className="mx-auto max-w-7xl px-4 mt-4">
            <div className="flex gap-0 items-stretch">
              {/* sidebar — hidden on mobile, matches w-[240px] of navbar category header */}
              <div className="hidden md:block w-[240px] shrink-0 h-[400px]">
                <CategorySidebar categories={parentCategories} />
              </div>
              {/* hero banner */}
              <div className="flex-1 h-[400px] overflow-hidden">
                <HeroBannerSlider />
              </div>
            </div>
          </section>

      {/* ── main content ── */}
      <div className="mx-auto max-w-7xl px-4 space-y-5 mt-5 pb-8">
        {/* ┌─────────────────────────────────────────────────┐
            │  2. Policy Strip                                │
            └─────────────────────────────────────────────────┘ */}
        <PolicyStrip />

        {/* ┌─────────────────────────────────────────────────┐
            │  3. Category Quick Access (circular icons)      │
            └─────────────────────────────────────────────────┘ */}
        <CategoryQuickAccess />

        {/* ┌─────────────────────────────────────────────────┐
            │  4. Flash Sale Section (2-column)               │
            └─────────────────────────────────────────────────┘ */}
        <FlashSaleSection
          products={flashProducts}
          isPending={flashQuery.isPending}
        />

        {/* ┌─────────────────────────────────────────────────┐
            │  5. Promotional Banner Grid                     │
            └─────────────────────────────────────────────────┘ */}
        <PromoBannerGrid />

        {/* ┌─────────────────────────────────────────────────┐
            │  5.5. Gian Hàng Nổi Bật (Featured Stores)      │
            └─────────────────────────────────────────────────┘ */}
        <FeaturedShopsSection />

        {/* ┌─────────────────────────────────────────────────┐
            │  6. Gợi ý sản phẩm (suggestion tabs + grid)    │
            └─────────────────────────────────────────────────┘ */}
        <HomeSuggestionTabs active={tab} onChange={setTab} />

        <div className="bg-white border border-t-0 border-line/50">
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
              Xem thêm <ArrowRight size={15} aria-hidden />
            </Link>
          </div>
        </div>

        {/* ┌─────────────────────────────────────────────────┐
            │  7. Footer SEO text block                       │
            └─────────────────────────────────────────────────┘ */}
        <div className="bg-white border border-line/50 p-6 text-center">
          <h2 className="text-base font-bold text-ink mb-2">
            MUA SẮM TRỰC TUYẾN – GÌ CŨNG CÓ
          </h2>
          <p className="text-xs text-ink-soft leading-relaxed max-w-2xl mx-auto">
            Khám phá hàng ngàn sản phẩm từ hàng trăm thương hiệu uy tín. Giá
            tốt nhất, giao hàng nhanh, bảo đảm hoàn tiền nếu không hài lòng.
          </p>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
