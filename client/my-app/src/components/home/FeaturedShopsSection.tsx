import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Store, ArrowRight, Package } from 'lucide-react';
import axios from 'axios';

interface FeaturedShop {
  id: number;
  shopName: string;
  avatar?: string | null;
  productCount: number;
  shopSetting?: {
    logo?: string | null;
    banner?: string | null;
    description?: string | null;
  } | null;
}

export function FeaturedShopsSection() {
  const { data: shops = [], isLoading } = useQuery<FeaturedShop[]>({
    queryKey: ['/shops/featured'],
    queryFn: async () => {
      const res = await axios.get('/shops/featured');
      return res.data;
    },
    staleTime: 5 * 60 * 1000,
  });

  if (!isLoading && shops.length === 0) {
    return null;
  }

  return (
    <section className="rounded-xl bg-white border border-line p-5 shadow-xs">
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent/10 text-accent">
              <Store size={16} />
            </span>
            <h2 className="text-base font-bold uppercase tracking-tight text-ink sm:text-lg">
              Gian Hàng Nổi Bật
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
            <div key={i} className="h-44 rounded-lg bg-paper-emit animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {shops.slice(0, 4).map((shop) => {
            const banner = shop.shopSetting?.banner || 'https://images.unsplash.com/photo-1557682250-33bd709cbe85?w=500&auto=format&fit=crop';
            const logo = shop.shopSetting?.logo || shop.avatar;

            return (
              <Link
                key={shop.id}
                to={`/shop/${shop.id}`}
                className="group relative flex flex-col overflow-hidden rounded-lg border border-line bg-white transition-all hover:border-accent hover:shadow-md"
              >
                {/* Banner */}
                <div
                  className="h-16 w-full bg-cover bg-center relative"
                  style={{ backgroundImage: `url(${banner})` }}
                >
                  <div className="absolute inset-0 bg-black/20" />
                </div>

                {/* Content */}
                <div className="p-3 pt-0 flex-1 flex flex-col text-center items-center">
                  <div className="-mt-6 mb-1.5 h-12 w-12 rounded-full border-2 border-white bg-white shadow-sm overflow-hidden grid place-items-center shrink-0">
                    {logo ? (
                      <img src={logo} alt={shop.shopName} className="h-full w-full object-cover" />
                    ) : (
                      <Store size={18} className="text-ink-soft" />
                    )}
                  </div>
                  <h3 className="text-xs font-bold text-ink line-clamp-1 group-hover:text-accent transition-colors">
                    {shop.shopName}
                  </h3>
                  <div className="mt-1 flex items-center gap-1 text-[11px] text-ink-soft">
                    <Package size={12} className="text-accent" />
                    <span>{shop.productCount} sản phẩm</span>
                  </div>
                  <span className="mt-2.5 inline-block w-full rounded bg-paper-emit py-1 text-[11px] font-semibold text-accent group-hover:bg-accent group-hover:text-white transition-colors">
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
