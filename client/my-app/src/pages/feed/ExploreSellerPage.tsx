import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Compass,
  Search,
  Store,
  Package,
  Users,
  Star,
  Sparkles,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { useExploreSellers, useFeaturedSocialSellers } from '../../api/social-feed';
import { FollowButton } from '../../components/FollowButton';

export function ExploreSellerPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const keywordParam = searchParams.get('keyword') || '';
  const [searchInput, setSearchInput] = useState(keywordParam);

  const { data: exploreSellers = [], isLoading: isExploreLoading } =
    useExploreSellers(keywordParam);
  const { data: featuredSellers = [], isLoading: isFeaturedLoading } =
    useFeaturedSocialSellers(user?.id);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setSearchParams({ keyword: searchInput.trim() });
    } else {
      setSearchParams({});
    }
  };

  return (
    <div className="min-h-screen bg-body-bg py-8 pb-16">
      <div className="mx-auto max-w-7xl px-4">
        {/* ── Hero Banner ── */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-accent via-accent/90 to-rose-600 p-8 text-white shadow-md mb-8">
          <div className="absolute right-0 top-0 -mt-10 -mr-10 h-64 w-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur-xs mb-3">
              <Compass size={14} />
              <span>Khám Phá Gian Hàng Uy Tín</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Kết Nối Trực Tiếp Với Từng Người Bán
            </h1>
            <p className="mt-2 text-sm sm:text-base text-white/90 leading-relaxed">
              Theo dõi các chủ shop yêu thích để nhận thông báo sớm nhất về mẫu mới,
              ưu đãi riêng và trải nghiệm mua sắm gắn kết.
            </p>

            {/* Search Box */}
            <form onSubmit={handleSearch} className="mt-6 flex max-w-md gap-2">
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft"
                />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Tìm kiếm theo tên gian hàng..."
                  className="w-full rounded-xl bg-white pl-10 pr-4 py-2.5 text-sm text-ink placeholder:text-ink-soft shadow-xs focus:outline-hidden focus:ring-2 focus:ring-white"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-ink/90 transition-colors"
              >
                Tìm
              </button>
            </form>
          </div>
        </div>

        {/* ── Featured Top Sellers ── */}
        {!keywordParam && (
          <section className="mb-10">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="grid h-7 w-7 place-items-center rounded-lg bg-accent/10 text-accent">
                  <TrendingUp size={16} />
                </div>
                <h2 className="text-lg font-bold text-ink">
                  Gian Hàng Nổi Bật Được Yêu Thích
                </h2>
              </div>
            </div>

            {isFeaturedLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-48 rounded-xl bg-white p-4 animate-pulse border border-line"
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {featuredSellers.map((seller) => {
                  const shopName = seller.shopName || seller.name;
                  const avatar = seller.shopSetting?.logo || seller.avatar;
                  const banner = seller.shopSetting?.banner;

                  return (
                    <div
                      key={seller.id}
                      className="group flex flex-col justify-between overflow-hidden rounded-xl border border-line/60 bg-white shadow-xs hover:shadow-md hover:border-accent/30 transition-all"
                    >
                      {/* Banner thumbnail */}
                      <div className="relative h-24 w-full bg-paper overflow-hidden">
                        {banner ? (
                          <img
                            src={banner}
                            alt=""
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="h-full w-full bg-gradient-to-r from-accent/10 to-rose-100" />
                        )}

                        <div className="absolute -bottom-5 left-4 h-12 w-12 rounded-full border-2 border-white bg-white overflow-hidden shadow-xs">
                          {avatar ? (
                            <img
                              src={avatar}
                              alt={shopName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="grid h-full w-full place-items-center bg-accent/10 text-accent font-bold">
                              <Store size={18} />
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Content */}
                      <div className="p-4 pt-6 flex-1 flex flex-col justify-between">
                        <div>
                          <Link
                            to={`/shop/${seller.id}`}
                            className="font-bold text-sm text-ink hover:text-accent truncate block transition-colors"
                          >
                            {shopName}
                          </Link>
                          <p className="mt-1 line-clamp-2 text-xs text-ink-soft leading-relaxed min-h-[32px]">
                            {seller.shopSetting?.description || 'Gian hàng chính hãng trên sàn'}
                          </p>

                          <div className="mt-3 flex items-center gap-3 text-xs text-ink-soft">
                            <span className="flex items-center gap-1 font-medium">
                              <Users size={12} className="text-accent" />
                              {seller._count.sellerFollowers} follower
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <Package size={12} />
                              {seller._count.createdProducts} SP
                            </span>
                          </div>
                        </div>

                        {/* Action buttons */}
                        <div className="mt-4 pt-3 border-t border-line/40 flex items-center justify-between gap-2">
                          <FollowButton
                            sellerId={seller.id}
                            initialFollowing={seller.isFollowing}
                            size="sm"
                          />
                          <Link
                            to={`/shop/${seller.id}`}
                            className="text-xs font-semibold text-accent hover:underline flex items-center gap-0.5"
                          >
                            <span>Ghé Shop</span>
                            <ArrowRight size={12} />
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ── All Explorable Sellers ── */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-ink">
              {keywordParam
                ? `Kết quả tìm kiếm cho "${keywordParam}" (${exploreSellers.length})`
                : 'Gian Hàng Đang Chờ Bạn Khám Phá'}
            </h2>
          </div>

          {isExploreLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-36 rounded-xl bg-white p-4 animate-pulse border border-line"
                />
              ))}
            </div>
          ) : exploreSellers.length === 0 ? (
            <div className="rounded-xl border border-line/60 bg-white p-12 text-center">
              <Store size={36} className="mx-auto text-ink-soft/40 mb-2" />
              <p className="font-semibold text-sm text-ink">
                Không tìm thấy gian hàng nào
              </p>
              <p className="text-xs text-ink-soft mt-1">
                Thử tìm với từ khóa khác hoặc quay lại danh sách đầy đủ.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {exploreSellers.map((seller) => {
                const shopName = seller.shopName || seller.name;
                const avatar = seller.shopSetting?.logo || seller.avatar;

                return (
                  <div
                    key={seller.id}
                    className="flex flex-col justify-between rounded-xl border border-line/60 bg-white p-4 shadow-xs hover:border-accent/30 hover:shadow-sm transition-all"
                  >
                    <div className="flex items-start gap-3">
                      <Link
                        to={`/shop/${seller.id}`}
                        className="relative h-12 w-12 shrink-0 rounded-full border border-line overflow-hidden bg-paper"
                      >
                        {avatar ? (
                          <img
                            src={avatar}
                            alt={shopName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center bg-accent/10 text-accent font-bold">
                            <Store size={18} />
                          </div>
                        )}
                      </Link>

                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/shop/${seller.id}`}
                          className="font-bold text-sm text-ink hover:text-accent truncate block transition-colors"
                        >
                          {shopName}
                        </Link>
                        <p className="line-clamp-2 text-xs text-ink-soft mt-0.5">
                          {seller.shopSetting?.description || 'Gian hàng uy tín'}
                        </p>

                        <div className="mt-2 flex items-center gap-3 text-xs text-ink-soft">
                          <span>{seller._count.sellerFollowers} follower</span>
                          <span>•</span>
                          <span>{seller._count.createdProducts} sản phẩm</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-line/40 flex items-center justify-between gap-2">
                      <FollowButton
                        sellerId={seller.id}
                        initialFollowing={seller.isFollowing}
                        size="sm"
                      />
                      <Link
                        to={`/shop/${seller.id}`}
                        className="text-xs font-semibold text-accent hover:underline flex items-center gap-0.5"
                      >
                        <span>Vào gian hàng</span>
                        <ArrowRight size={13} />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
