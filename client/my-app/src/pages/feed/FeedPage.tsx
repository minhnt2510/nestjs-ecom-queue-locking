import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Rss,
  Compass,
  Layers,
  Sparkles,
  RefreshCw,
  Plus,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { useSocialFeed, type SellerPostType } from '../../api/social-feed';
import { SellerPostCard } from '../../components/feed/SellerPostCard';
import { FollowingSidebar } from '../../components/feed/FollowingSidebar';
import { EmptyFeed } from '../../components/feed/EmptyFeed';

export function FeedPage() {
  const { user } = useAuth();
  const isSeller = user?.roleId === 2;

  const [activeFilter, setActiveFilter] = useState<'ALL' | SellerPostType>('ALL');
  const { data: feedData, isLoading, isRefetching, refetch } = useSocialFeed();

  const posts = feedData?.data ?? [];
  const filteredPosts = posts.filter((p) => {
    if (activeFilter === 'ALL') return true;
    return p.type === activeFilter;
  });

  const filterTabs = [
    { key: 'ALL', label: 'TẤT CẢ' },
    { key: 'NEW_PRODUCT', label: 'HÀNG MỚI VỀ' },
    { key: 'ANNOUNCEMENT', label: 'THÔNG BÁO & ƯU ĐÃI' },
    { key: 'STORY', label: 'HẬU TRƯỜNG & CHẾ TÁC' },
  ] as const;

  return (
    <div className="min-h-screen bg-body-bg py-6">
      <div className="mx-auto max-w-7xl px-4">
        {/* ── Top Header Banner — Hallmark Architectural Layout ── */}
        <div className="mb-6 rounded-xs bg-ink p-6 sm:p-8 text-white shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-5 border border-line-strong">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-accent">
              NHẬT KÝ THƯƠNG HIỆU & NGHỆ NHÂN
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[0.05em] text-white mt-1">
              Bảng Tin Thiết Kế & Chế Tác
            </h1>
            <p className="text-xs sm:text-sm text-white/70 mt-1 max-w-xl leading-relaxed">
              Theo dõi nhịp điệu xưởng may, kiệt tác mới và thông báo mở bán trực tiếp từ các nhà mốt thủ công.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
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

        {/* ── Main Layout: Feed + Sidebar ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Feed Column (8 cols on lg) */}
          <main className="lg:col-span-8 space-y-4">
            {/* Filter Chips — Clean Typographic Uppercase Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {filterTabs.map((tab) => {
                const isActive = activeFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveFilter(tab.key)}
                    className={`inline-flex items-center whitespace-nowrap rounded-xs px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-accent text-white shadow-xs border border-accent'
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
