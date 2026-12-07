import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Sparkles, X } from 'lucide-react';
import { useBrandControllerFindAll, useCategoryControllerFindAll } from '@/api/hooks';
import type { SearchIntentResult } from '@/features/assistant/api/assistant';
import { ProductBrowser, hasProductFilters } from '@/features/catalog/components/ProductBrowser';
import { StoreCategoryShowcase } from '@/features/home/components/StoreCategoryShowcase';
import { StoreSearchHero } from '@/features/home/components/StoreSearchHero';
import { RecommendedForYou } from '@/features/ai-shopping/components/RecommendedForYou';
import { formatVND } from '@/utils/format';
import { tr } from '@/lib/i18n';

/** Chip giải thích AI đã hiểu câu tìm kiếm thế nào (chỉ có khi vừa tìm bằng AI). */
function AiIntentChips({ result }: { result: SearchIntentResult }) {
  const chip = 'rounded-full bg-white px-2.5 py-0.5 font-semibold text-ink border border-line/60';
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
      <Sparkles size={14} className="text-gold" aria-hidden />
      <span>{result.usedAi ? tr('home.ai_hieu_la') : tr('home.da_loc_theo')}</span>
      {(result.matchAny ?? result.usedAi) && result.keywords.length > 0 ? (
        <span className={chip}>{tr('home.tu_khoa')} {result.keywords.join(', ')}</span>
      ) : (
        result.keyword && <span className={chip}>{tr('home.tu_khoa')} {result.keyword}</span>
      )}
      {result.categoryName && <span className={chip}>{tr('home.danh_muc_2')} {result.categoryName}</span>}
      {result.brandName && <span className={chip}>{tr('home.thuong_hieu')} {result.brandName}</span>}
      {(result.minPrice || result.maxPrice) && (
        <span className={chip}>
          {tr('home.gia')} {result.minPrice ? formatVND(result.minPrice) : tr('home.0d')} –{' '}
          {result.maxPrice ? formatVND(result.maxPrice) : tr('home.khong_gioi_han')}
        </span>
      )}
      {result.sortBy === 'price' && (
        <span className={chip}>{result.order === 'asc' ? tr('home.gia_thap_truoc') : tr('home.gia_cao_truoc')}</span>
      )}
    </div>
  );
}

/**
 * Sàn Mua Sắm: trang duy nhất để tìm và xem sản phẩm.
 * Chưa lọc gì thì hiện ô tìm kiếm lớn, dải cam kết, danh mục và lưới sản phẩm;
 * khi có từ khóa/bộ lọc thì chỉ hiện kết quả.
 */
export function StorePage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const filtering = hasProductFilters(searchParams);
  const navState = location.state as { aiResult?: SearchIntentResult; aiQuery?: string } | null;
  const aiResult = navState?.aiResult;

  const categoryQuery = useCategoryControllerFindAll({ query: { select: (res) => res.data } });
  const brandQuery = useBrandControllerFindAll({
    query: { select: (res) => res.data, enabled: !!searchParams.get('brandId') },
  });
  const categories = categoryQuery.data ?? [];

  // Tìm bằng AI: tiêu đề là câu người dùng gõ ("đồ đi biển"), tải lại trang thì là danh sách cụm từ khóa.
  const keyword =
    searchParams.get('keyword') ??
    (searchParams.get('anyKeyword') ? navState?.aiQuery ?? searchParams.get('anyKeyword')!.split(',').join(', ') : null);
  const category = categories.find((c) => String(c.id) === searchParams.get('categoryId'));
  const brand = (brandQuery.data ?? []).find((b) => String(b.id) === searchParams.get('brandId'));
  const title = keyword ? tr('home.ket_qua_cho', { keyword: keyword }) : category?.name ?? brand?.name ?? tr('home.ket_qua_loc');

  return (
    <div className="min-h-screen bg-body-bg pb-12">
      {!filtering && (
        <>
          <StoreSearchHero />
          <StoreCategoryShowcase categories={categories} />
          <div className="mx-auto max-w-7xl px-4">
            <RecommendedForYou className="mt-8" />
          </div>
        </>
      )}

      <section id="store-results" className="mx-auto mt-8 max-w-7xl scroll-mt-28 px-4">
        <ProductBrowser
          header={(total) =>
            filtering ? (
              <div className="mb-4">
                <StoreSearchHero key={location.key} compact />
                <nav className="mt-5 flex flex-wrap items-center gap-1.5 text-xs text-ink-soft" aria-label="Breadcrumb">
                  <Link to="/store" className="hover:text-accent">
                    {tr('home.san_mua_sam')}
                  </Link>
                  <span aria-hidden>/</span>
                  <span className="font-semibold text-ink">{title}</span>
                </nav>
                <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <h1 className="page-title">{title}</h1>
                  <span className="text-sm text-ink-soft">
                    {total === undefined ? tr('home.dang_tai') : tr('home.san_pham', { total: total })}
                  </span>
                  <Link
                    to="/store"
                    className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                  >
                    <X size={13} aria-hidden /> {tr('home.xoa_tim_kiem')}
                  </Link>
                </div>
                {aiResult && <AiIntentChips result={aiResult} />}
              </div>
            ) : (
              <div className="mb-3 flex items-baseline justify-between">
                <h2 className="text-lg font-bold text-ink">{tr('home.goi_y_cho_ban')}</h2>
                {total !== undefined && <span className="text-xs text-ink-soft">{total} {tr('home.san_pham_3')}</span>}
              </div>
            )
          }
        />
      </section>
    </div>
  );
}
