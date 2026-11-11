import React from 'react';
import { Link } from 'react-router-dom';
import { Store, ArrowRight, Package } from 'lucide-react';
import { useShopsControllerSearchShops } from '../../api/hooks';

export function FeaturedShopsSection() {
  const { data, isLoading } = useShopsControllerSearchShops(
    { keyword: '' },
    {
      query: {
        select: (res: any) => res.data,
      },
    }
  );

  const shops = (data as any[]) || [];

  return (
    <section className="my-8">
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent/10 text-accent">
              <Store size={12} />
            </span>
            <h2 className="text-base sm:text-lg font-bold text-ink uppercase tracking-wide">
              Gian hàng nổi bật
            </h2>
          </div>
          <p className="text-xs text-ink-soft mt-0.5">
            Các cửa hàng uy tín được khách hàng tin dùng nhất
          </p>
        </div>
        <Link
          to="/shops"
          className="inline-flex items-center gap-1 text-xs font-bold text-accent hover:underline group"
        >
          Xem tất cả ({shops.length})
          <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-56 rounded-lg bg-paper-emit animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {shops.slice(0, 4).map((shop, idx) => {
            const fallbackBanners = [
              '/uploads/feed/artisan_stories/artisan_01.jpg',
              '/uploads/feed/artisan_stories/artisan_02.jpg',
              '/uploads/feed/artisan_stories/artisan_03.jpg',
              '/uploads/feed/artisan_stories/artisan_04.jpg',
            ];
            const banner = shop.shopSetting?.banner || fallbackBanners[idx % fallbackBanners.length];
            const logo = shop.shopSetting?.logo || shop.avatar;

            return (
              <Link
                key={shop.id}
                to={`/shop/${shop.id}`}
                className="group relative flex flex-col overflow-hidden rounded-lg border border-line bg-white transition-all hover:border-accent hover:shadow-md"
              >
                {/* Banner: Tỉ lệ 16:8 chuẩn panorama cho xưởng thủ công, không bị cắt bẹp */}
                <div
                  className="aspect-[16/8] w-full bg-cover bg-center relative transition-transform duration-500 group-hover:scale-105"
                  style={{ backgroundImage: `url(${banner})` }}
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                </div>

                {/* Content */}
                <div className="p-3 pt-0 flex-1 flex flex-col text-center items-center relative z-10 bg-white">
                  <div className="-mt-7 mb-2 h-14 w-14 rounded-full border-2 border-white bg-white shadow-md overflow-hidden grid place-items-center shrink-0">
                    {logo ? (
                      <img src={logo} alt={shop.shopName} className="h-full w-full object-cover" />
                    ) : (
                      <Store size={20} className="text-ink-soft" />
                    )}
                  </div>
                  <h3 className="text-xs font-bold text-ink line-clamp-1 group-hover:text-accent transition-colors">
                    {shop.shopName}
                  </h3>
                  <div className="mt-1 flex items-center gap-1 text-[11px] text-ink-soft">
                    <Package size={12} className="text-accent" />
                    <span>{shop.productCount} sản phẩm</span>
                  </div>
                  <span className="mt-3 inline-block w-full rounded bg-paper-emit py-1.5 text-[11px] font-semibold text-accent group-hover:bg-accent group-hover:text-white transition-colors">
                    Ghé thăm
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
