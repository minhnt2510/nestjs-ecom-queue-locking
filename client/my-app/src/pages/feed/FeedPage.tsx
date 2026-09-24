import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Rss,
  Compass,
  ShoppingBag,
  Bell,
  Camera,
  Layers,
  Sparkles,
  RefreshCw,
  PlusCircle,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { useSocialFeed, type SellerPostType } from '../../api/social-feed';
import { SellerPostCard } from '../../components/feed/SellerPostCard';
import { FollowingSidebar } from '../../components/feed/FollowingSidebar';
import { EmptyFeed } from '../../components/feed/EmptyFeed';

export function FeedPage() {
  const { user, status } = useAuth();
  const isSeller = user?.roleId === 2;

  const [activeFilter, setActiveFilter] = useState<'ALL' | SellerPostType>('ALL');
  const { data: feedData, isLoading, isRefetching, refetch } = useSocialFeed();

  const posts = feedData?.data ?? [];
  const filteredPosts = posts.filter((p) => {
    if (activeFilter === 'ALL') return true;
    return p.type === activeFilter;
  });

  const filterTabs = [
    { key: 'ALL', label: 'Tất cả tin', icon: Layers },
    { key: 'NEW_PRODUCT', label: '🛍️ Hàng mới về', icon: ShoppingBag },
    { key: 'ANNOUNCEMENT', label: '📢 Ưu đãi & Thông báo', icon: Bell },
    { key: 'STORY', label: '📸 Hậu trường & Câu chuyện', icon: Camera },
  ] as const;

  return (
    <div className="min-h-screen bg-body-bg py-6">
      <div className="mx-auto max-w-7xl px-4">
        {/* ── Top Header Banner ── */}
        <div className="mb-6 rounded-2xl bg-gradient-to-r from-ink via-ink/95 to-ink-soft p-6 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur-xs mb-2">
              <Rss size={13} className="text-accent" />
              <span>Sàn Đa Người Bán · Social Commerce</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Bảng Tin Gian Hàng (Seller Feed)
            </h1>
            <p className="text-xs sm:text-sm text-white/80 mt-1 max-w-xl">
              Cập nhật bài đăng, hàng mới về và câu chuyện kinh doanh thời gian thực từ các chủ shop bạn quan tâm.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isSeller && (
              <Link
                to="/seller/posts"
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-accent/90 transition-all"
              >
                <PlusCircle size={15} />
                <span>Đăng bài của Shop</span>
              </Link>
            )}

            <button
              onClick={() => refetch()}
              disabled={isRefetching}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs sm:text-sm font-medium text-white hover:bg-white/20 transition-colors"
              title="Làm mới bảng tin"
            >
              <RefreshCw size={14} className={isRefetching ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Làm mới</span>
            </button>
          </div>
        </div>

        {/* ── Main Layout: Feed + Sidebar ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Feed Column (8 cols on lg) */}
          <main className="lg:col-span-8 space-y-4">
            {/* Filter Chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {filterTabs.map((tab) => {
                const isActive = activeFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveFilter(tab.key)}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-accent text-white shadow-xs'
                        : 'bg-white text-ink-soft border border-line hover:border-ink-soft/40 hover:text-ink'
                    }`}
                  >
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Posts Stream */}
            {isLoading ? (
              <div className="space-y-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-line/60 bg-white p-5 space-y-3 animate-pulse"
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
                    <div className="aspect-video w-full rounded-lg bg-paper" />
                  </div>
                ))}
              </div>
            ) : filteredPosts.length === 0 ? (
              <EmptyFeed />
            ) : (
              <div className="space-y-4">
                {filteredPosts.map((post) => (
                  <SellerPostCard key={post.id} post={post} />
                ))}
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
