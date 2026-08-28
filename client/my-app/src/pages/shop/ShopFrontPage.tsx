
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { MessageCircle, Plus, Store, Users, Clock } from 'lucide-react';
import {
  useShopsControllerGetShop,
  useProductControllerFindAll,
  useCategoryControllerFindAll,
} from '../../api/hooks';
import { ProductCard } from '../../components/ProductCard';
import { Pagination } from '../../components/Pagination';
import { pickName } from '../../lib/format';
import clsx from 'clsx';
import { useAuth } from '../../auth/AuthContext';

export function ShopFrontPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { status } = useAuth();
  const sellerId = Number(id);

  const { data: shop } = useShopsControllerGetShop(sellerId, {
    query: { enabled: !!sellerId, select: (res) => res.data },
  });

  const categoryId = searchParams.get('categoryId');
  const page = Number(searchParams.get('page') || 1);

  const { data: categoryData } = useCategoryControllerFindAll({
    query: { select: (res) => res.data },
  });

  const { data: productsData } = useProductControllerFindAll({
    sellerId,
    categoryId: categoryId ? Number(categoryId) : undefined,
    page,
    limit: 24,
  }, {
    query: { enabled: !!sellerId, select: (res) => res.data },
  });

  const totalPages = productsData ? Math.max(1, Math.ceil(productsData.total / productsData.limit)) : 1;

  if (!shop) return <div className="p-8 text-center">Đang tải thông tin shop...</div>;

  const joinedDate = shop.createdAt ? new Date(shop.createdAt as string).toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' }) : 'Vài tháng trước';

  return (
    <div className="bg-paper min-h-screen pb-12">
      {/* SHOP HEADER */}
      <div className="bg-white shadow-sm">
        <div className="mx-auto max-w-7xl px-4 py-6">
          <div className="relative overflow-hidden rounded-xl bg-ink text-white shadow-md flex flex-col md:flex-row items-center p-6 gap-8">
            {/* Banner Background */}
            <div 
              className="absolute inset-0 z-0 opacity-40 bg-cover bg-center blur-sm scale-105"
              style={{ backgroundImage: `url(${(shop.shopSetting as Record<string, unknown>)?.banner || 'https://images.unsplash.com/photo-1557682250-33bd709cbe85'})` }}
            />
            <div className="absolute inset-0 bg-black/30 z-0" />

            {/* Avatar & Basic Info */}
            <div className="relative z-10 flex flex-col sm:flex-row items-center gap-6 w-full md:w-auto">
              <div className="h-24 w-24 shrink-0 rounded-full bg-white border-4 border-white/20 shadow-lg overflow-hidden grid place-items-center">
                {(shop.shopSetting as Record<string, unknown>)?.logo ? (
                  <img src={(shop.shopSetting as Record<string, unknown>).logo} alt={shop.shopName as string} className="h-full w-full object-cover" />
                ) : (
                  <Store className="text-ink-soft" size={32} />
                )}
              </div>
              <div className="text-center sm:text-left">
                <h1 className="text-2xl font-bold text-white drop-shadow-md">{shop.shopName as string}</h1>
                <p className="text-white/80 text-sm mt-1">
                  {(shop.shopSetting as Record<string, unknown>)?.vacationMode ? '🔴 Đang tạm nghỉ' : '🟢 Online 1 giờ trước'}
                </p>
                <div className="mt-4 flex flex-wrap gap-2 justify-center sm:justify-start">
                  <button className="flex items-center gap-2 rounded-sm bg-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/30 backdrop-blur-sm transition-colors border border-white/10">
                    <Plus size={16} />
                    Theo dõi
                  </button>
                  {status === 'authenticated' && (
                    <Link 
                      to={`/chat?sellerId=${shop.id}`}
                      className="flex items-center gap-2 rounded-sm bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-paper-emit transition-colors"
                    >
                      <MessageCircle size={16} />
                      Chat
                    </Link>
                  )}
                </div>
              </div>
            </div>

            {/* Shop Stats */}
            <div className="relative z-10 hidden md:grid grid-cols-2 lg:grid-cols-4 gap-6 ml-auto pl-8 border-l border-white/20 text-sm">
              <div className="flex items-center gap-3">
                <Store className="text-white/70" size={20} />
                <div>
                  <div className="text-white/70">Sản phẩm:</div>
                  <div className="font-semibold text-accent-light">{productsData?.total ?? 0}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Users className="text-white/70" size={20} />
                <div>
                  <div className="text-white/70">Người theo dõi:</div>
                  <div className="font-semibold text-accent-light">2k</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <MessageCircle className="text-white/70" size={20} />
                <div>
                  <div className="text-white/70">Tỉ lệ phản hồi:</div>
                  <div className="font-semibold text-accent-light">99%</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Clock className="text-white/70" size={20} />
                <div>
                  <div className="text-white/70">Tham gia:</div>
                  <div className="font-semibold text-accent-light">{joinedDate}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* TABS NAVIGATION */}
        <div className="mx-auto max-w-7xl px-4">
          <div className="flex items-center gap-8 overflow-x-auto border-b border-line hide-scrollbar">
            <button 
              onClick={() => { searchParams.delete('categoryId'); setSearchParams(searchParams); }}
              className={clsx(
                "whitespace-nowrap border-b-2 py-4 px-2 text-base font-medium transition-colors",
                !categoryId ? "border-accent text-accent" : "border-transparent text-ink-soft hover:text-ink"
              )}
            >
              TẤT CẢ SẢN PHẨM
            </button>
            {categoryData?.slice(0, 8).map(cat => (
              <button 
                key={cat.id}
                onClick={() => { searchParams.set('categoryId', String(cat.id)); setSearchParams(searchParams); }}
                className={clsx(
                  "whitespace-nowrap border-b-2 py-4 px-2 text-base font-medium transition-colors uppercase",
                  categoryId === String(cat.id) ? "border-accent text-accent" : "border-transparent text-ink-soft hover:text-ink"
                )}
              >
                {pickName(cat.translations)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SHOP CONTENT */}
      <div className="mx-auto max-w-7xl px-4 mt-6">
        
        {/* Vouchers Section (Mock) */}
        {!categoryId && (
           <div className="mb-8">
             <h2 className="text-lg font-bold text-ink uppercase mb-4">Mã Giảm Giá Của Shop</h2>
             <div className="flex gap-4 overflow-x-auto pb-2 hide-scrollbar">
               {[1, 2, 3].map(i => (
                 <div key={i} className="min-w-[280px] rounded-lg border border-accent-soft/30 bg-accent-soft/10 p-4 flex items-center gap-4 relative overflow-hidden">
                   <div className="absolute left-0 top-0 bottom-0 w-2 border-l-4 border-accent border-dashed" />
                   <div className="flex-1 pl-2">
                     <div className="font-bold text-accent">Giảm {i * 10}%</div>
                     <div className="text-xs text-ink-soft mt-1">Đơn tối thiểu {i * 100}k</div>
                     <div className="text-xs text-ink-soft mt-0.5">HSD: 30.12.2026</div>
                   </div>
                   <button className="shrink-0 rounded bg-accent px-4 py-1.5 text-xs font-semibold text-white">Lưu</button>
                 </div>
               ))}
             </div>
           </div>
        )}

        {/* Products Grid */}
        <div className="mb-4 flex items-center justify-between">
           <h2 className="text-lg font-bold text-ink uppercase">
             {categoryId ? 'SẢN PHẨM THEO DANH MỤC' : 'Gợi ý cho bạn'}
           </h2>
        </div>

        {productsData?.data.length === 0 ? (
          <div className="py-20 text-center text-ink-soft bg-white rounded-lg shadow-sm">
            Không tìm thấy sản phẩm nào.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {productsData?.data.map((p) => (
              <ProductCard key={p.id} product={p as Record<string, unknown>} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-8 flex justify-center">
            <Pagination
              page={page}
              totalPages={totalPages}
              onPage={(p: number) => {
                searchParams.set('page', String(p));
                setSearchParams(searchParams);
              }}
            />
          </div>
        )}

      </div>
    </div>
  );
}
