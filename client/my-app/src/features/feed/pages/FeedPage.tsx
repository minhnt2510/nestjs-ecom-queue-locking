import { useState, useMemo } from 'react';
import {
  RefreshCw,
  Search,
  X,
  Filter,
  Users,
  Flame,
  Video,
  Star,
  Compass,
  BookOpen,
} from 'lucide-react';
import { useSocialFeed, type SellerPostItem } from '@/features/feed/api/feed';
import { SocialFeedCard } from '@/features/feed/components/post/SocialFeedCard';
import { FeedTrendingSidebar } from '@/features/feed/components/sidebar/FeedTrendingSidebar';
import { ArtisanStoryReel } from '@/features/feed/components/ArtisanStoryReel';
import { TodayVouchersDrop } from '@/features/feed/components/sidebar/TodayVouchersDrop';
import { FlashSaleSection } from '@/features/feed/components/sidebar/FlashSaleSection';
import { SOCIAL_FEED_SEED_ITEMS } from '@/features/feed/data/socialFeedSeed';
import type { SocialFeedItem, FeedContentType } from '@/features/feed/types/feed';
import { tr } from '@/lib/i18n';

type SocialTab =
  | 'FOR_YOU'
  | 'SHORT_VIDEO'
  | 'KOC_REVIEW'
  | 'BRAND_POST'
  | 'FOLLOWING';

const TRENDING_HASHTAGS = [
  'LAtelier',
  'LuaBaoLoc',
  'DamLuaDaHoi',
  'DoDaBespoke',
  'GoodyearWelted',
  'GomWabiSabi',
  'MenHoaBien',
  'NuocHoaNiche',
  'DenDaTravertine',
  'MinimalLiving',
];

export function FeedPage() {

  // Primary Feed Tab
  const [activeTab, setActiveTab] = useState<SocialTab>('FOR_YOU');

  // Filters
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedSellerId, setSelectedSellerId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch backend feed data
  const backendTabParam = activeTab === 'FOLLOWING' ? 'FOLLOWING' : 'FOR_YOU';
  const {
    data: feedData,
    isLoading,
    isRefetching,
    refetch,
  } = useSocialFeed(backendTabParam);

  // Bài đăng thật của shop → định dạng thẻ feed. Chỉ dùng số liệu thật (lượt thích, sản phẩm, giá);
  // không tự sinh bình luận/lượt lưu/điểm đánh giá cho bài thật.
  const convertedBackendPosts: SocialFeedItem[] = useMemo(() => {
    if (!feedData?.data) return [];
    return feedData.data.map((post: SellerPostItem) => {
      const type: FeedContentType = 'BRAND_POST';
      const postDate = new Date(post.createdAt);
      const diffHours = Math.max(1, Math.floor((Date.now() - postDate.getTime()) / 3_600_000));
      const timeLabel = diffHours < 24 ? tr('feed.gio_truoc_2', { diffHours: diffHours }) : tr('feed.ngay_truoc_2', { v: Math.floor(diffHours / 24) });
      const first = post.products?.[0];
      const shopName = post.seller.shop?.name || post.seller.name;
      return {
        id: `post-${post.id}`,
        backendPostId: post.id,
        type,
        author: {
          id: post.seller.id,
          name: post.seller.name,
          shopName,
          avatar: post.seller.shop?.logo || post.seller.avatar || '',
          badgeText: tr('feed.gian_hang'),
          followersCount: post.seller._count?.followers ?? 0,
          isFollowing: post.isFollowing || false,
        },
        content: post.content,
        hashtags: [],
        createdAt: timeLabel,
        likesCount: post.likesCount ?? 0,
        hasLiked: post.liked ?? false,
        commentsCount: post.commentsCount ?? 0,
        sharesCount: 0,
        savesCount: 0,
        comments: [],
        pinnedProduct: first
          ? { id: first.id, name: first.name, price: first.price, image: first.image ?? '', shopName, shopId: post.seller.id }
          : undefined,
        brandData: post.images?.length ? { carouselImages: post.images, lookbookTitle: '', followerBonus: '' } : undefined,
      };
    });
  }, [feedData?.data]);

  // Combine user created posts, seed posts, and backend posts
  const allPosts = useMemo(() => {
    const combined = [...SOCIAL_FEED_SEED_ITEMS];
    for (const bp of convertedBackendPosts) {
      if (!combined.some((item) => String(item.id) === String(bp.id))) {
        combined.push(bp);
      }
    }
    return combined;
  }, [convertedBackendPosts]);

  // Filter posts
  const filteredPosts = useMemo(() => {
    return allPosts.filter((item) => {
      if (activeTab === 'SHORT_VIDEO' && item.type !== 'SHORT_VIDEO') return false;
      if (activeTab === 'KOC_REVIEW' && item.type !== 'KOC_REVIEW') return false;
      if (activeTab === 'BRAND_POST' && item.type !== 'BRAND_POST') return false;
      if (activeTab === 'FOLLOWING' && !item.author.isFollowing) return false;

      if (selectedSellerId !== null && item.author.id !== selectedSellerId) {
        return false;
      }

      if (selectedTag !== null) {
        const needle = selectedTag.toLowerCase();
        const hasTag = item.hashtags.some((t) => t.toLowerCase() === needle);
        const hasText = item.content.toLowerCase().includes(needle);
        if (!hasTag && !hasText) return false;
      }

      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const contentMatch = item.content.toLowerCase().includes(query);
        const authorMatch =
          item.author.name.toLowerCase().includes(query) ||
          (item.author.shopName || '').toLowerCase().includes(query) ||
          (item.author.handle || '').toLowerCase().includes(query);
        const prodMatch = (item.pinnedProduct?.name || '').toLowerCase().includes(query);
        const tagMatch = item.hashtags.some((t) => t.toLowerCase() === needleClean(query));
        if (!contentMatch && !authorMatch && !prodMatch && !tagMatch) return false;
      }

      return true;
    });
  }, [allPosts, activeTab, selectedSellerId, selectedTag, searchQuery]);

  function needleClean(q: string) {
    return q.replace(/^#/, '');
  }

  const hasActiveFilters =
    selectedSellerId !== null || selectedTag !== null || searchQuery.trim() !== '';

  const handleResetFilters = () => {
    setSelectedSellerId(null);
    setSelectedTag(null);
    setSearchQuery('');
  };

  const tabsConfig = [
    { key: 'FOR_YOU', label: tr('feed.tat_ca_bai_viet'), icon: Flame },
    { key: 'SHORT_VIDEO', label: tr('feed.video_quy_trinh'), icon: Video },
    { key: 'KOC_REVIEW', label: tr('feed.review_giam_tuyen'), icon: Star },
    { key: 'BRAND_POST', label: tr('feed.lookbook_xuong'), icon: BookOpen },
    { key: 'FOLLOWING', label: tr('feed.dang_theo_doi_4'), icon: Users },
  ] as const;

  return (
    <div className="min-h-screen bg-body-bg py-6">
      <div className="mx-auto max-w-7xl px-4 space-y-5">
        {/* ── Top Header: Nhất quán nhận diện Vendaria ── */}
        <div className="rounded-sm bg-ink p-6 sm:p-7 text-white shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-5 border border-line-strong">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-accent">
                VENDARIA CURATED COMMERCE
              </span>
              <span className="h-1 w-1 rounded-full bg-white/40" />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                {tr('feed.chuoi_ban_hang_sales_chain')}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[0.03em] text-white">
              {tr('feed.bang_tin_thu_cong_thiet_ke')}
            </h1>
            <p className="text-xs sm:text-sm text-white/70 max-w-xl leading-relaxed">
              {tr('feed.kham_pha_video_quy_trinh_xuong')}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <button
              onClick={() => refetch()}
              disabled={isRefetching}
              className="inline-flex items-center gap-1.5 rounded-xs bg-white/10 hover:bg-white/20 px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-white border border-white/20 transition-colors cursor-pointer"
              title={tr('feed.lam_moi_bang_tin')}
            >
              <RefreshCw size={13} className={isRefetching ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* ── Story Reel: Nhật ký Xưởng chế tác ── */}
        <ArtisanStoryReel
          selectedSellerId={selectedSellerId}
          onSelectSeller={(sellerId) => setSelectedSellerId(sellerId)}
        />

        {/* ── Vouchers Hôm Nay: Vùng ưu đãi duy nhất, tập trung ── */}
        <TodayVouchersDrop />

        {/* ── Ưu Đãi Xưởng Thủ Công Hôm Nay ── */}
        <FlashSaleSection />

        {/* ── Main Layout: Stream + Sidebar ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Main Feed Column (8 cols) */}
          <main className="lg:col-span-8 space-y-4">
            {/* ── Navigation Stream Tabs: Rõ ràng, không Live ảo ── */}
            <div className="rounded-sm border border-line bg-white p-2 shadow-xs">
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none">
                {tabsConfig.map((tab) => {
                  const isActive = activeTab === tab.key;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => {
                        setActiveTab(tab.key);
                        handleResetFilters();
                      }}
                      className={`flex items-center gap-1.5 py-2 px-3 text-xs font-semibold uppercase tracking-wider rounded-xs transition-colors shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-ink text-white shadow-xs'
                          : 'bg-paper-emit/60 text-ink-soft hover:text-ink hover:bg-paper-emit'
                      }`}
                    >
                      <Icon
                        size={13}
                        className={isActive ? 'text-accent' : ''}
                      />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ── Hashtag Pills & Search Bar: Đậm chất Vendaria ── */}
            <div className="rounded-sm border border-line bg-white p-3.5 shadow-xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-ink-soft shrink-0 mr-1">
                    {tr('feed.chu_de')}
                  </span>
                  {TRENDING_HASHTAGS.map((tag) => {
                    const isActive = selectedTag === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSelectedTag(isActive ? null : tag)}
                        className={`inline-flex items-center whitespace-nowrap text-[11px] font-medium px-2.5 py-1 rounded-xs border transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-accent border-accent text-white font-semibold'
                            : 'bg-white border-line text-ink-soft hover:border-ink-soft hover:text-ink'
                        }`}
                      >
                        #{tag}
                      </button>
                    );
                  })}
                </div>

                <div className="relative w-full sm:w-56 shrink-0">
                  <Search
                    size={13}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-soft"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={tr('feed.tim_tac_pham_xuong')}
                    className="w-full rounded-xs border border-line bg-paper-emit/40 pl-8 pr-7 py-1 text-xs text-ink placeholder:text-ink-soft/70 focus:border-accent focus:bg-white focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>

              {hasActiveFilters && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-line/40 text-xs">
                  <div className="flex items-center gap-1.5 text-ink-soft">
                    <Filter size={12} className="text-accent" />
                    <span>
                      {tr('feed.dang_loc')} {filteredPosts.length} {tr('feed.bai_viet_phu_hop')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="text-accent font-bold uppercase tracking-wider text-[11px] hover:underline cursor-pointer"
                  >
                    {tr('feed.xoa_tat_ca_bo_loc')}
                  </button>
                </div>
              )}
            </div>

            {/* ── Posts Stream ── */}
            {isLoading && allPosts.length === 0 ? (
              <div className="space-y-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-sm border border-line bg-white p-5 space-y-3 animate-pulse"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-paper" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-1/3 rounded bg-paper" />
                        <div className="h-2 w-1/4 rounded bg-paper" />
                      </div>
                    </div>
                    <div className="h-4 w-5/6 rounded bg-paper" />
                    <div className="aspect-[16/9] w-full rounded-xs bg-paper" />
                  </div>
                ))}
              </div>
            ) : filteredPosts.length === 0 ? (
              <div className="rounded-sm border border-line bg-white p-10 text-center shadow-xs">
                <Compass size={32} className="mx-auto text-ink-soft/40 mb-3" />
                <h3 className="font-bold text-base text-ink">
                  {tr('feed.khong_tim_thay_bai_dang_phu')}
                </h3>
                <p className="text-xs text-ink-soft mt-1 max-w-sm mx-auto">
                  {tr('feed.hay_thu_tim_tu_khoa_khac')}
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xs bg-ink text-white px-3.5 py-1.5 text-xs font-semibold hover:bg-ink-soft"
                >
                  {tr('feed.xem_tat_ca')}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredPosts.map((item) => (
                  <SocialFeedCard
                    key={item.id}
                    item={item}
                    onTagClick={(tag) => setSelectedTag(tag)}
                  />
                ))}
              </div>
            )}
          </main>

          {/* Sidebar Column (4 cols) */}
          <aside className="lg:col-span-4">
            <FeedTrendingSidebar />
          </aside>
        </div>
      </div>

    </div>
  );
}
