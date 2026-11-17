import { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Store, Search, MessageCircle, Package, ArrowRight } from 'lucide-react';
import { useShopsControllerSearchShops } from '../../../api/hooks';
import { FollowButton } from '../../feed/components/FollowButton';

export function ShopsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const keywordParam = searchParams.get('keyword') || '';
  const [searchInput, setSearchInput] = useState(keywordParam);

  const { data: shops = [], isLoading } = useShopsControllerSearchShops(
    { keyword: keywordParam },
    { query: { select: (res: any) => res.data } }
  );

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setSearchParams({ keyword: searchInput.trim() });
    } else {
      setSearchParams({});
    }
  };

  return (
    <div className="min-h-screen bg-body-bg pb-12">
      {/* Hero Banner */}
      <section className="bg-ink text-white py-12 px-4 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-accent/20 to-transparent pointer-events-none" />
        <div className="mx-auto max-w-7xl relative z-10 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/20 px-3 py-1 text-xs font-semibold text-accent mb-3 border border-accent/30">
            <Store size={14} />
            Hệ Thống Đa Gian Hàng
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl text-white">
            Khám Phá Các Gian Hàng Đối Tác
          </h1>
          <p className="mt-2 text-white/70 text-sm max-w-xl mx-auto">
            Hàng trăm cửa hàng chính hãng và người bán uy tín với hàng ngàn sản phẩm chất lượng cao đang chờ đón bạn.
          </p>

          {/* Search bar */}
          <form onSubmit={handleSearch} className="mt-6 max-w-lg mx-auto flex items-center gap-2">
            <div className="relative flex-1">
              <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" />
              <input
                type="text"
                placeholder="Tìm kiếm theo tên cửa hàng..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full rounded-lg bg-white pl-10 pr-4 py-2.5 text-sm text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-accent px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-strong transition-colors"
            >
              Tìm kiếm
            </button>
          </form>
        </div>
      </section>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl px-4 mt-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-ink flex items-center gap-2">
            <Store size={20} className="text-accent" />
            {keywordParam ? `Kết quả tìm kiếm cho "${keywordParam}"` : 'Tất Cả Gian Hàng'}
          </h2>
          <span className="text-xs font-medium text-ink-soft">
            {shops.length} gian hàng đang hoạt động
          </span>
        </div>

        {isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="h-56 rounded-xl bg-white p-4 shadow-sm animate-pulse border border-line" />
            ))}
          </div>
        ) : shops.length === 0 ? (
          <div className="rounded-xl bg-white p-16 text-center shadow-sm border border-line">
            <Store size={48} className="mx-auto text-ink-soft/40 mb-3" />
            <p className="text-base font-bold text-ink">Không tìm thấy gian hàng nào</p>
            <p className="mt-1 text-sm text-ink-soft max-w-sm mx-auto">
              Không có gian hàng nào phù hợp với từ khóa "{keywordParam}". Hãy thử tìm kiếm với từ khóa khác hoặc xem tất cả gian hàng.
            </p>
            <button
              onClick={() => {
                setSearchInput('');
                setSearchParams({});
              }}
              className="mt-4 rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white hover:bg-accent-strong transition-colors"
            >
              Xem tất cả gian hàng
            </button>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {shops.map((shop: any, idx: number) => {
              const fallbackBanners = [
                '/uploads/feed/artisan_stories/artisan_01.jpg',
                '/uploads/feed/artisan_stories/artisan_02.jpg',
                '/uploads/feed/artisan_stories/artisan_03.jpg',
                '/uploads/feed/artisan_stories/artisan_04.jpg',
                '/uploads/feed/artisan_stories/artisan_05.jpg',
                '/uploads/feed/artisan_stories/artisan_06.jpg',
              ];
              const banner = shop.shopSetting?.banner || fallbackBanners[idx % fallbackBanners.length];
              const logo = shop.shopSetting?.logo || shop.avatar;

              return (
                <div
                  key={shop.id}
                  className="group overflow-hidden rounded-xl bg-white border border-line shadow-xs hover:border-accent/40 hover:shadow-md transition-all flex flex-col"
                >
                  {/* Banner */}
                  <div
                    className="aspect-[16/7] w-full bg-cover bg-center relative"
                    style={{ backgroundImage: `url(${banner})` }}
                  >
                    <div className="absolute inset-0 bg-black/25" />
                  </div>

                  {/* Body */}
                  <div className="p-4 pt-0 flex-1 flex flex-col relative">
                    {/* Logo */}
                    <div className="-mt-8 mb-2 flex items-end justify-between">
                      <div className="h-16 w-16 rounded-full border-2 border-white bg-white shadow-md overflow-hidden grid place-items-center shrink-0">
                        {logo ? (
                          <img src={logo} alt={shop.shopName} className="h-full w-full object-cover" />
                        ) : (
                          <Store size={24} className="text-ink-soft" />
                        )}
                      </div>
                      <span className="rounded bg-accent/10 px-2 py-0.5 text-[10px] font-bold text-accent">
                        Shop Uy Tín
                      </span>
                    </div>

                    {/* Name & Desc */}
                    <h3 className="font-bold text-base text-ink line-clamp-1 group-hover:text-accent transition-colors">
                      {shop.shopName}
                    </h3>
                    <p className="mt-1 text-xs text-ink-soft line-clamp-2 min-h-8">
                      {shop.shopSetting?.description || 'Chuyên cung cấp các sản phẩm chất lượng cao với dịch vụ tận tâm.'}
                    </p>

                    {/* Stats */}
                    <div className="mt-3 flex items-center gap-1.5 text-xs text-ink-soft border-t border-line/60 pt-2.5">
                      <Package size={14} className="text-accent" />
                      <span>{shop.productCount ?? 0} sản phẩm</span>
                    </div>

                    {/* Action buttons */}
                    <div className="mt-4 pt-2 flex items-center gap-2">
                      <FollowButton sellerId={shop.id} size="sm" />
                      <Link
                        to={`/shop/${shop.id}`}
                        className="flex-1 flex items-center justify-center gap-1 rounded-lg bg-accent px-3 py-2 text-xs font-bold text-white hover:bg-accent-strong transition-colors"
                      >
                        Vào Shop <ArrowRight size={13} />
                      </Link>
                      <Link
                        to={`/chat?sellerId=${shop.id}`}
                        className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-paper-emit text-ink-soft hover:text-accent hover:border-accent transition-colors shrink-0"
                        title="Chat với shop"
                      >
                        <MessageCircle size={15} />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
