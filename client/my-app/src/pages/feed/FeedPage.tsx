import React, { useState, useMemo, useEffect } from 'react';
import { toast } from 'sonner';
import { Link, useNavigate } from 'react-router-dom';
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
  Plus,
  Award,
  BookOpen,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { useSocialFeed, type SellerPostItem } from '../../api/social-feed';
import { SocialFeedCard } from '../../components/feed/SocialFeedCard';
import { FeedTrendingSidebar } from '../../components/feed/FeedTrendingSidebar';
import { ArtisanStoryReel } from '../../components/feed/ArtisanStoryReel';
import { TodayVouchersDrop } from '../../components/feed/TodayVouchersDrop';
import { FlashSaleSection } from '../../components/feed/FlashSaleSection';
import { useMyCurator } from '../../api/curator';
import { SOCIAL_FEED_SEED_ITEMS } from '../../data/social-feed-seed';
import type { SocialFeedItem, FeedContentType } from '../../types/social-feed-extended';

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
  const { user } = useAuth();
  const navigate = useNavigate();
  // Curator: trạng thái hồ sơ thật từ backend (thay cờ localStorage của bản gốc)
  const { data: myCurator } = useMyCurator(!!user);
  const curatorStatus = myCurator?.profile?.status;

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
      const type: FeedContentType = post.type === 'STORY' ? 'KOC_REVIEW' : 'BRAND_POST';
      const postDate = new Date(post.publishedAt ?? post.createdAt);
      const diffHours = Math.max(1, Math.floor((Date.now() - postDate.getTime()) / 3_600_000));
      const timeLabel = diffHours < 24 ? `${diffHours} giờ trước` : `${Math.floor(diffHours / 24)} ngày trước`;
      const first = post.products?.[0];
      const legacyImage = (() => {
        const imgs = post.product?.skus?.[0]?.images;
        try {
          const parsed = typeof imgs === 'string' ? JSON.parse(imgs) : imgs;
          return Array.isArray(parsed) && parsed.length ? String(parsed[0]) : '';
        } catch {
          return '';
        }
      })();
      const shopName = post.seller.shopName || post.seller.name;
      return {
        id: `post-${post.id}`,
        backendPostId: post.id,
        type,
        author: {
          id: post.seller.id,
          name: post.seller.name,
          shopName,
          avatar: post.seller.shopSetting?.logo || post.seller.avatar || '',
          badgeText: 'Gian hàng',
          followersCount: post.seller._count?.sellerFollowers ?? 0,
          isFollowing: post.isFollowing || false,
        },
        content: post.content,
        hashtags: [],
        createdAt: timeLabel,
        likesCount: post.likesCount ?? 0,
        hasLiked: post.liked ?? false,
        commentsCount: 0,
        sharesCount: 0,
        savesCount: 0,
        comments: [],
        pinnedProduct: first
          ? { id: first.id, name: first.name, price: first.price, image: first.image ?? '', shopName, shopId: post.seller.id }
          : post.product
            ? {
                id: post.product.id,
                name: post.product.translations?.[0]?.name || `Sản phẩm #${post.product.id}`,
                price: post.product.skus?.[0]?.price ?? post.product.basePrice,
                image: legacyImage,
                shopName,
                shopId: post.seller.id,
              }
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
    { key: 'FOR_YOU', label: 'TẤT CẢ BÀI VIẾT', icon: Flame },
    { key: 'SHORT_VIDEO', label: 'VIDEO QUY TRÌNH', icon: Video },
    { key: 'KOC_REVIEW', label: 'REVIEW GIÁM TUYỂN', icon: Star },
    { key: 'BRAND_POST', label: 'LOOKBOOK XƯỞNG', icon: BookOpen },
    { key: 'FOLLOWING', label: 'ĐANG THEO DÕI', icon: Users },
  ] as const;

  const handleOpenCreatorAction = () => {
    if (!user) {
      toast.info('Vui lòng đăng nhập để đăng ký curator');
      return;
    }
    navigate('/curator');
  };

  return (
    <div className="min-h-screen bg-body-bg py-6">
      <div className="mx-auto max-w-7xl px-4 space-y-5">
        {/* ── Top Header: Nhất quán nhận diện L'ATELIER ── */}
        <div className="rounded-sm bg-ink p-6 sm:p-7 text-white shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-5 border border-line-strong">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-accent">
                L'ATELIER CURATED COMMERCE
              </span>
              <span className="h-1 w-1 rounded-full bg-white/40" />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                CHUỖI BÁN HÀNG SALES CHAIN
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[0.03em] text-white">
              Bảng Tin Thủ Công & Thiết Kế Độc Bản
            </h1>
            <p className="text-xs sm:text-sm text-white/70 max-w-xl leading-relaxed">
              Khám phá video quy trình xưởng may, góc nhìn nghệ nhân và đánh giá chân thực từ cộng đồng giám tuyển thời trang & không gian sống.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            {/* Nút Đăng Bài Ghim Tác Phẩm cho Curator */}
            <button
              type="button"
              onClick={handleOpenCreatorAction}
              className="inline-flex items-center gap-1.5 rounded-xs bg-accent px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-white shadow-xs hover:bg-accent-strong transition-colors cursor-pointer"
            >
              <Plus size={14} />
              <span>
                {curatorStatus === 'APPROVED'
                  ? 'Tủ hàng của tôi'
                  : curatorStatus === 'PENDING'
                    ? 'Hồ sơ curator đang chờ duyệt'
                    : 'Đăng ký Curator'}
              </span>
            </button>

            <Link
              to="/curators"
              className="inline-flex items-center gap-1.5 rounded-xs bg-white/10 hover:bg-white/20 px-3.5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white border border-white/20 transition-colors"
            >
              <Award size={13} />
              <span>Khám phá Curator</span>
            </Link>

            <button
              onClick={() => refetch()}
              disabled={isRefetching}
              className="inline-flex items-center gap-1.5 rounded-xs bg-white/10 hover:bg-white/20 px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-white border border-white/20 transition-colors cursor-pointer"
              title="Làm mới bảng tin"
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

            {/* ── Hashtag Pills & Search Bar: Đậm chất L'ATELIER ── */}
            <div className="rounded-sm border border-line bg-white p-3.5 shadow-xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-ink-soft shrink-0 mr-1">
                    Chủ đề:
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
                    placeholder="Tìm tác phẩm, xưởng..."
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
                  Không tìm thấy bài đăng phù hợp
                </h3>
                <p className="text-xs text-ink-soft mt-1 max-w-sm mx-auto">
                  Hãy thử tìm từ khóa khác hoặc xóa tiêu chí lọc để xem toàn bộ bảng tin.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xs bg-ink text-white px-3.5 py-1.5 text-xs font-semibold hover:bg-ink-soft"
                >
                  Xem tất cả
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
