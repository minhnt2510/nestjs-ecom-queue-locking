import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, Sparkles, Store, ArrowRight, Heart } from 'lucide-react';
import { useFeaturedSocialSellers } from '../../api/social-feed';
import { FollowButton } from '../FollowButton';

export function FollowingEmptyState() {
  const { data: featuredSellers = [], isLoading } = useFeaturedSocialSellers();

  return (
    <div className="rounded-xs border border-line-strong bg-white p-6 sm:p-8 shadow-xs">
      <div className="max-w-xl mx-auto text-center">
        <div className="mx-auto w-12 h-12 rounded-full bg-accent/10 border border-accent/20 grid place-items-center text-accent mb-3">
          <Heart size={22} className="fill-accent/20" />
        </div>
        <span className="text-[10px] font-bold uppercase tracking-widest text-accent">
          CÁ NHÂN HÓA BẢNG TIN
        </span>
        <h3 className="font-display text-xl sm:text-2xl font-bold text-ink mt-1">
          Bạn Chưa Theo Dõi Gian Hàng Nào
        </h3>
        <p className="text-xs sm:text-sm text-ink-soft mt-2 leading-relaxed">
          Kênh này sẽ hiển thị các bài đăng, ảnh hậu trường và thông báo mở bán từ các nhà mốt bạn quan tâm. Hãy bấm theo dõi các xưởng thủ công nổi bật dưới đây để bắt đầu:
        </p>
      </div>

      {/* Suggested 3 Artisans Grid */}
      <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {isLoading
          ? Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="rounded-xs border border-line/50 p-4 bg-paper-emit/30 animate-pulse space-y-3 text-center"
              >
                <div className="mx-auto h-16 w-16 rounded-full bg-paper" />
                <div className="h-3 w-3/4 mx-auto rounded bg-paper" />
                <div className="h-2 w-1/2 mx-auto rounded bg-paper" />
              </div>
            ))
          : featuredSellers.slice(0, 3).map((seller) => {
              const avatar = seller.shopSetting?.logo || seller.avatar;
              const shopName = seller.shopName || seller.name;
              const specialty =
                seller.shopSetting?.description?.split('•')[0]?.trim() || 'Thủ công mỹ nghệ';

              return (
                <div
                  key={seller.id}
                  className="rounded-xs border border-line/60 bg-paper-emit/20 p-4 flex flex-col items-center text-center transition-colors hover:border-line-strong"
                >
                  <Link
                    to={`/shop/${seller.id}`}
                    className="relative h-16 w-16 rounded-full overflow-hidden border border-line mb-3 bg-white group"
                  >
                    {avatar ? (
                      <img
                        src={avatar}
                        alt={shopName}
                        className="h-full w-full object-cover transition-transform group-hover:scale-105"
                      />
                    ) : (
                      <div className="grid h-full w-full place-items-center bg-accent-soft text-accent font-bold text-base">
                        {shopName.slice(0, 1)}
                      </div>
                    )}
                  </Link>

                  <Link
                    to={`/shop/${seller.id}`}
                    className="font-bold text-sm text-ink hover:text-accent transition-colors line-clamp-1"
                  >
                    {shopName}
                  </Link>
                  <span className="text-[10px] text-accent font-medium mt-0.5 line-clamp-1">
                    {specialty}
                  </span>
                  <span className="text-[11px] text-ink-soft mt-1">
                    {seller._count.sellerFollowers} người theo dõi
                  </span>

                  <div className="mt-4 w-full">
                    <FollowButton
                      sellerId={seller.id}
                      initialFollowing={seller.isFollowing}
                      className="w-full justify-center text-xs"
                      size="sm"
                    />
                  </div>
                </div>
              );
            })}
      </div>

      <div className="mt-6 pt-4 border-t border-line/40 text-center">
        <Link
          to="/explore"
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-accent hover:underline"
        >
          <Compass size={14} />
          <span>Khám phá toàn bộ danh bạ xưởng chế tác</span>
          <ArrowRight size={13} />
        </Link>
      </div>
    </div>
  );
}
