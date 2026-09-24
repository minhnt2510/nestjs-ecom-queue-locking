import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Rss,
  Compass,
  Sparkles,
  RefreshCw,
  Plus,
  Search,
  X,
  Filter,
  Users,
  Flame,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { useSocialFeed, type SellerPostType } from '../../api/social-feed';
import { SellerPostCard } from '../../components/feed/SellerPostCard';
import { FollowingSidebar } from '../../components/feed/FollowingSidebar';
import { EmptyFeed } from '../../components/feed/EmptyFeed';
import { ArtisanStoryReel } from '../../components/feed/ArtisanStoryReel';
import { ArtisanSpotlightCard } from '../../components/feed/ArtisanSpotlightCard';
import { FollowingEmptyState } from '../../components/feed/FollowingEmptyState';

type FeedTab = 'FOR_YOU' | 'FOLLOWING';

const CRAFT_TAGS = [
  { tag: 'Lụa tơ tằm', keyword: 'lụa' },
  { tag: 'Đồ da thảo mộc', keyword: 'da' },
  { tag: 'Gốm hỏa biến', keyword: 'gốm' },
  { tag: 'Trang sức bạc', keyword: 'bạc' },
  { tag: 'Trà sen Tây Hồ', keyword: 'trà' },
] as const;

export function FeedPage() {
  const { user } = useAuth();
  const isSeller = user?.roleId === 2;

  // Stream Tab (Tier 3: Dành cho bạn vs Đang theo dõi)
  const [activeTab, setActiveTab] = useState<FeedTab>('FOR_YOU');

  // Filter states
  const [activeType, setActiveType] = useState<'ALL' | SellerPostType>('ALL');
  const [selectedSellerId, setSelectedSellerId] = useState<number | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch feed with tab
  const {
    data: feedData,
    isLoading,
    isRefetching,
    refetch,
  } = useSocialFeed(activeTab);

  const posts = feedData?.data ?? [];
  const isFollowingEmpty = activeTab === 'FOLLOWING' && (feedData?.isFollowingEmpty || posts.length === 0);

  // Client-side filtering for ultra responsive feel
  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      // 1. Filter by Post Type
      if (activeType !== 'ALL' && post.type !== activeType) {
        return false;
      }

      // 2. Filter by Selected Seller (from Story Reel)
      if (selectedSellerId !== null && post.sellerId !== selectedSellerId) {
        return false;
      }

      // 3. Filter by Craft Tag
      if (selectedTag !== null) {
        const needle = selectedTag.toLowerCase();
        const contentMatch = post.content.toLowerCase().includes(needle);
        const shopMatch = (post.seller.shopName || '').toLowerCase().includes(needle);
        if (!contentMatch && !shopMatch) return false;
      }

      // 4. Filter by Search Query
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const contentMatch = post.content.toLowerCase().includes(query);
        const shopMatch = (post.seller.shopName || post.seller.name || '').toLowerCase().includes(query);
        const prodMatch = (post.product?.translations?.[0]?.name || '').toLowerCase().includes(query);
        if (!contentMatch && !shopMatch && !prodMatch) return false;
      }

      return true;
    });
  }, [posts, activeType, selectedSellerId, selectedTag, searchQuery]);

  const hasActiveFilters =
    activeType !== 'ALL' || selectedSellerId !== null || selectedTag !== null || searchQuery.trim() !== '';

  const handleResetFilters = () => {
    setActiveType('ALL');
    setSelectedSellerId(null);
    setSelectedTag(null);
    setSearchQuery('');
  };

  const filterTabs = [
    { key: 'ALL', label: 'TẤT CẢ BÀI VIẾT' },
    { key: 'NEW_PRODUCT', label: 'HÀNG MỚI VỀ' },
    { key: 'ANNOUNCEMENT', label: 'THÔNG BÁO & ƯU ĐÃI' },
    { key: 'STORY', label: 'HẬU TRƯỜNG & CHẾ TÁC' },
  ] as const;

  return (
    <div className="min-h-screen bg-body-bg py-6">
      <div className="mx-auto max-w-7xl px-4 space-y-6">
        {/* ── Top Header Banner — Luxury Architectural Layout ── */}
        <div className="rounded-xs bg-ink p-6 sm:p-8 text-white shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-5 border border-line-strong relative overflow-hidden">
          <div className="relative z-10">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-accent">
                NHẬT KÝ THƯƠNG HIỆU & NGHỆ NHÂN
              </span>
              <span className="h-1 w-1 rounded-full bg-accent" />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                SÀN ĐA NGƯỜI BÁN THỦ CÔNG
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[0.04em] text-white mt-1.5">
              Bảng Tin Thiết Kế & Chế Tác
            </h1>
            <p className="text-xs sm:text-sm text-white/70 mt-1 max-w-xl leading-relaxed">
              Theo dõi nhịp điệu xưởng may, kiệt tác mới và thông báo mở bán trực tiếp từ các nhà mốt thủ công.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 relative z-10">
            {isSeller && (
              <Link
                to="/seller/posts"
                className="inline-flex items-center gap-1.5 rounded-xs bg-accent px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-xs hover:bg-accent-strong transition-colors"
              >
                <Plus size={14} />
                <span>Đăng bài gian hàng</span>
              </Link>
            )}

            <button
              onClick={() => refetch()}
              disabled={isRefetching}
              className="inline-flex items-center gap-1.5 rounded-xs bg-white/10 px-3.5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-white/20 transition-colors cursor-pointer"
              title="Cập nhật bài đăng mới"
            >
              <RefreshCw size={13} className={isRefetching ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Làm mới</span>
            </button>
          </div>
        </div>

        {/* ── Artisan Story Reel (Nhật Ký Xưởng Chế Tác) ── */}
        <ArtisanStoryReel
          selectedSellerId={selectedSellerId}
          onSelectSeller={(sellerId) => setSelectedSellerId(sellerId)}
        />

        {/* ── Main Layout: Feed + Sidebar ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Feed Column (8 cols on lg) */}
          <main className="lg:col-span-8 space-y-4">
            {/* ── Tier 3 Dual Stream Selector Tabs ── */}
            <div className="rounded-xs border border-line/70 bg-white p-2 shadow-xs">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('FOR_YOU');
                    handleResetFilters();
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold uppercase tracking-wider rounded-xs transition-colors cursor-pointer ${
                    activeTab === 'FOR_YOU'
                      ? 'bg-ink text-white shadow-xs'
                      : 'text-ink-soft hover:text-ink hover:bg-paper-emit'
                  }`}
                >
                  <Sparkles size={14} className={activeTab === 'FOR_YOU' ? 'text-accent' : ''} />
                  <span>Dành Cho Bạn</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('FOLLOWING');
                    handleResetFilters();
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold uppercase tracking-wider rounded-xs transition-colors cursor-pointer ${
                    activeTab === 'FOLLOWING'
                      ? 'bg-ink text-white shadow-xs'
                      : 'text-ink-soft hover:text-ink hover:bg-paper-emit'
                  }`}
                >
                  <Users size={14} className={activeTab === 'FOLLOWING' ? 'text-accent' : ''} />
                  <span>Đang Theo Dõi</span>
                </button>
              </div>
            </div>

            {/* ── Filter Toolbar & Search Bar ── */}
            <div className="rounded-xs border border-line/70 bg-white p-3.5 shadow-xs space-y-3">
              {/* Top Row: Post Type Tabs */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none flex-1">
                  {filterTabs.map((tab) => {
                    const isActive = activeType === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveType(tab.key)}
                        className={`inline-flex items-center whitespace-nowrap rounded-xs px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-accent text-white shadow-xs border border-accent'
                            : 'bg-paper-emit text-ink-soft border border-line hover:border-ink-soft/40 hover:text-ink'
                        }`}
                      >
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Middle Row: Craft Material Chips & Search Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-line/40">
                {/* Craft Material Tags */}
                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-ink-soft shrink-0 mr-1">
                    Chất liệu:
                  </span>
                  {CRAFT_TAGS.map(({ tag, keyword }) => {
                    const isTagActive = selectedTag === keyword;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSelectedTag(isTagActive ? null : keyword)}
                        className={`inline-flex items-center whitespace-nowrap text-[11px] font-medium px-2.5 py-1 rounded-xs border transition-colors cursor-pointer ${
                          isTagActive
                            ? 'bg-accent/15 border-accent text-accent font-semibold'
                            : 'bg-white border-line text-ink-soft hover:border-ink-soft hover:text-ink'
                        }`}
                      >
                        #{tag}
                      </button>
                    );
                  })}
                </div>

                {/* Realtime Search Input */}
                <div className="relative w-full sm:w-56 shrink-0">
                  <Search
                    size={13}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-soft"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm bài viết, nghệ nhân..."
                    className="w-full rounded-xs border border-line bg-paper-emit/50 pl-8 pr-7 py-1 text-xs text-ink placeholder:text-ink-soft/70 focus:border-accent focus:bg-white focus:outline-none"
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

              {/* Active Filter Indicator Banner */}
              {hasActiveFilters && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-line/40 text-xs">
                  <div className="flex items-center gap-1.5 text-ink-soft">
                    <Filter size={12} className="text-accent" />
                    <span>
                      Đang lọc: {filteredPosts.length} bài viết phù hợp
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="text-accent font-bold uppercase tracking-wider text-[11px] hover:underline cursor-pointer"
                  >
                    Xóa tất cả bộ lọc
                  </button>
                </div>
              )}
            </div>

            {/* ── Posts Stream ── */}
            {isLoading ? (
              <div className="space-y-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-xs border border-line/60 bg-white p-5 space-y-3 animate-pulse"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-paper" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-1/3 rounded bg-paper" />
                        <div className="h-2 w-1/4 rounded bg-paper" />
                      </div>
                    </div>
                    <div className="h-4 w-5/6 rounded bg-paper" />
                    <div className="h-4 w-4/6 rounded bg-paper" />
                    <div className="aspect-[16/9] w-full rounded-xs bg-paper" />
                  </div>
                ))}
              </div>
            ) : isFollowingEmpty ? (
              <FollowingEmptyState />
            ) : filteredPosts.length === 0 ? (
              <div className="rounded-xs border border-line/70 bg-white p-8 text-center shadow-xs">
                <Compass size={32} className="mx-auto text-ink-soft/40 mb-3" />
                <h3 className="font-bold text-base text-ink">
                  Không tìm thấy bài đăng phù hợp
                </h3>
                <p className="text-xs text-ink-soft mt-1 max-w-sm mx-auto">
                  Vui lòng thử tìm từ khóa khác hoặc xóa bớt tiêu chí lọc để xem toàn bộ bảng tin.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-4 inline-flex items-center gap-1 rounded-xs bg-accent px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-accent-strong transition-colors cursor-pointer"
                >
                  Xóa bộ lọc
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {filteredPosts.map((post, index) => {
                  return (
                    <React.Fragment key={post.id}>
                      <SellerPostCard post={post} />

                      {/* Editorial Artisan Feature Spotlight inserted after post #2 */}
                      {index === 1 && (
                        <ArtisanSpotlightCard
                          sellerId={12}
                          shopName="Tiệm May Lụa An Nhiên"
                          avatarUrl="https://images.unsplash.com/photo-1544441893-675973e31985?w=400&q=80"
                          craftSpecialty="Lụa tơ tằm Bảo Lộc & Áo dài thủ công"
                          quote="Mỗi thước lụa dệt từ kén vàng nguyên bản, nhuộm sắc màu tự nhiên từ thảo mộc non cao. Chúng tôi lưu giữ từng đường kim mũi chỉ như một khúc ca tri ân cội nguồn thủ công Việt."
                          location="Bảo Lộc, Lâm Đồng"
                          followersCount={1420}
                          productsCount={24}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            )}
          </main>

          {/* Sidebar Column (4 cols on lg) */}
          <aside className="lg:col-span-4">
            <FollowingSidebar />
          </aside>
        </div>
      </div>
    </div>
  );
}
