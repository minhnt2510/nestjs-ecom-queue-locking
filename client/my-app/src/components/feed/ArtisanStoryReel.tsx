import React from 'react';
import { Sparkles, Store, CheckCircle } from 'lucide-react';
import { useFeaturedSocialSellers, type ExploreSellerItem } from '../../api/social-feed';

interface ArtisanStoryReelProps {
  selectedSellerId?: number | null;
  onSelectSeller: (sellerId: number | null) => void;
}

export function ArtisanStoryReel({
  selectedSellerId,
  onSelectSeller,
}: ArtisanStoryReelProps) {
  const { data: featuredSellers = [], isLoading } = useFeaturedSocialSellers();

  if (isLoading) {
    return (
      <div className="rounded-xs border border-line/70 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-4 overflow-x-auto pb-1 scrollbar-none">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex flex-col items-center gap-2 shrink-0 animate-pulse">
              <div className="h-16 w-16 rounded-full bg-paper" />
              <div className="h-2.5 w-16 rounded bg-paper" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (featuredSellers.length === 0) return null;

  return (
    <div className="rounded-xs border border-line/70 bg-white p-4 shadow-xs">
      <div className="flex items-center justify-between pb-3 border-b border-line/40 mb-3">
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="text-accent" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-ink">
            Nhật Ký Xưởng Chế Tác & Nhà Mốt
          </h2>
        </div>
        {selectedSellerId && (
          <button
            type="button"
            onClick={() => onSelectSeller(null)}
            className="text-[11px] font-semibold text-accent hover:underline cursor-pointer"
          >
            Xem tất cả xưởng
          </button>
        )}
      </div>

      <div className="flex items-center gap-4 sm:gap-6 overflow-x-auto pb-1 scrollbar-none">
        {/* All Stories Button */}
        <button
          type="button"
          onClick={() => onSelectSeller(null)}
          className="flex flex-col items-center gap-1.5 shrink-0 group cursor-pointer"
        >
          <div
            className={`relative h-15 w-15 sm:h-16 sm:w-16 rounded-full grid place-items-center transition-all ${
              selectedSellerId === null
                ? 'ring-2 ring-accent ring-offset-2 bg-ink text-white shadow-xs'
                : 'border border-line bg-paper-emit text-ink-soft group-hover:border-accent group-hover:text-accent'
            }`}
          >
            <Store size={22} />
          </div>
          <span
            className={`text-[11px] font-bold text-center truncate max-w-[70px] ${
              selectedSellerId === null ? 'text-accent' : 'text-ink'
            }`}
          >
            Tất cả
          </span>
          <span className="text-[9px] text-ink-soft -mt-1 uppercase tracking-wider">
            Bảng tin
          </span>
        </button>

        {/* Featured Sellers */}
        {featuredSellers.map((seller: ExploreSellerItem) => {
          const isSelected = selectedSellerId === seller.id;
          const avatarUrl = seller.shopSetting?.logo || seller.avatar;
          const shopName = seller.shopName || seller.name;
          const craftDesc =
            seller.shopSetting?.description?.split('•')[0]?.trim() || 'Thủ công';

          return (
            <button
              key={seller.id}
              type="button"
              onClick={() => onSelectSeller(isSelected ? null : seller.id)}
              className="flex flex-col items-center gap-1.5 shrink-0 group cursor-pointer"
              title={`Xem bài đăng từ ${shopName}`}
            >
              <div
                className={`relative h-15 w-15 sm:h-16 sm:w-16 rounded-full p-0.5 transition-all ${
                  isSelected
                    ? 'ring-2 ring-accent ring-offset-2'
                    : 'ring-1.5 ring-accent/40 group-hover:ring-accent group-hover:scale-103'
                }`}
              >
                <div className="h-full w-full rounded-full overflow-hidden bg-paper-emit border border-white">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={shopName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center bg-accent-soft text-accent font-bold text-xs">
                      {shopName.slice(0, 1)}
                    </div>
                  )}
                </div>

                {/* Subtle active status indicator dot */}
                <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white ring-1 ring-emerald-600/30" />
              </div>

              <span
                className={`text-[11px] font-bold text-center truncate max-w-[80px] transition-colors ${
                  isSelected ? 'text-accent' : 'text-ink group-hover:text-accent'
                }`}
              >
                {shopName}
              </span>
              <span className="text-[9px] text-ink-soft -mt-1 uppercase tracking-wider truncate max-w-[80px]">
                {craftDesc}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
