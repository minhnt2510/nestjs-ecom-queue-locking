
import { ShopPageBlocks } from '@/features/storefront/components/ShopPageBlocks';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { MessageCircle, Store, Users, Clock, Rss, MapPin, ShoppingBag } from 'lucide-react';
import {
  useShopsControllerGetShop,
  useProductControllerFindAll,
  useCategoryControllerFindAll,
} from '@/api/hooks';
import { useSellerPosts } from '@/features/feed/api/feed';
import { ProductCard } from '@/features/catalog/components/product/ProductCard';
import { Pagination } from '@/components/common/Pagination';
import { FollowButton } from '@/features/feed/components/FollowButton';
import { SellerPostCard } from '@/features/feed/components/post/SellerPostCard';
import clsx from 'clsx';
import { useAuth } from '@/features/auth/context/AuthContext';
import { tr } from '@/lib/i18n';

export function ShopFrontPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { status, user } = useAuth();
  const sellerId = Number(id);

  const [activeTab, setActiveTab] = useState<'PRODUCTS' | 'POSTS'>('PRODUCTS');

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

  const { data: postsData, isLoading: isPostsLoading } = useSellerPosts(
    sellerId,
    1,
    10,
    user?.id
  );
  const shopPosts = postsData?.data ?? [];

  const totalPages = productsData ? Math.max(1, Math.ceil(productsData.total / productsData.limit)) : 1;

  if (!shop) return <div className="p-8 text-center">{tr('storefront.dang_tai_thong_tin_shop')}</div>;

  const joinedDate = shop.createdAt ? new Date(shop.createdAt as string).toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' }) : tr('storefront.vai_thang_truoc');
  const followersCount = shop.followersCount ?? 0;

  return (
    <div className="bg-paper min-h-screen pb-12">
      {/* SHOP HEADER */}
      <div className="bg-white shadow-sm">
        <div className="mx-auto max-w-7xl px-4 py-6">
          <div className="relative overflow-hidden rounded-xl bg-ink text-white shadow-md flex flex-col md:flex-row items-center p-6 gap-8">
            {/* Banner Background */}
            <div 
              className="absolute inset-0 z-0 opacity-40 bg-cover bg-center blur-sm scale-105"
              style={{ backgroundImage: `url(${(shop as any).shop?.banner || '/uploads/products/fashion_silk/silk_11.jpg'})` }}
            />
            <div className="absolute inset-0 bg-black/30 z-0" />

            {/* Avatar & Basic Info */}
            <div className="relative z-10 flex flex-col sm:flex-row items-center gap-6 w-full md:w-auto">
              <div className="h-24 w-24 shrink-0 rounded-full bg-white border-4 border-white/20 shadow-lg overflow-hidden grid place-items-center">
                {(shop as any).shop?.logo ? (
                  <img src={(shop as any).shop?.logo as string} alt={(shop as any).shopName} className="h-full w-full object-cover" />
                ) : (
                  <Store className="text-ink-soft" size={32} />
                )}
              </div>
              <div className="text-center sm:text-left">
                <h1 className="text-2xl font-bold text-white drop-shadow-md">{(shop as any).shopName}</h1>
                <div className="mt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2.5 text-xs text-white/90">
                  <span>{(shop as any).shop?.vacationMode ? tr('storefront.dang_tam_nghi') : tr('storefront.dang_hoat_dong')}</span>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-semibold text-accent-light">
                    <MapPin size={13} className="text-gold" />
                    {(shop as any).shop?.pickupAddress || (shop as any).shop?.pickupProvinceCode || tr('storefront.tp_ho_chi_minh')}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 justify-center sm:justify-start items-center">
                  <FollowButton sellerId={sellerId} size="md" showCount />
                  {status === 'authenticated' && (
                    <Link 
                      to={`/chat?sellerId=${shop.id}`}
                      className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-paper-emit transition-colors"
                    >
                      <MessageCircle size={16} />
                      Chat shop
                    </Link>
                  )}
                </div>
              </div>
            </div>

            {/* Shop Stats */}
            <div className="relative z-10 hidden md:grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6 ml-auto pl-8 border-l border-white/20 text-sm">
              <div className="flex items-center gap-3">
                <Store className="text-white/70" size={20} />
                <div>
                  <div className="text-white/70">{tr('storefront.san_pham_2')}</div>
                  <div className="font-semibold text-accent-light">{productsData?.total ?? 0}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Users className="text-white/70" size={20} />
                <div>
                  <div className="text-white/70">{tr('storefront.nguoi_theo_doi')}</div>
                  <div className="font-semibold text-accent-light">{followersCount}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <ShoppingBag className="text-white/70" size={20} />
                <div>
                  <div className="text-white/70">{tr('storefront.da_ban')}</div>
                  <div className="font-semibold text-accent-light">{(shop.soldCount ?? 0).toLocaleString('vi-VN')}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Rss className="text-white/70" size={20} />
                <div>
                  <div className="text-white/70">{tr('storefront.bai_viet')}</div>
                  <div className="font-semibold text-accent-light">{shopPosts.length}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Clock className="text-white/70" size={20} />
                <div>
                  <div className="text-white/70">{tr('storefront.tham_gia')}</div>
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
              onClick={() => {
                setActiveTab('PRODUCTS');
                searchParams.delete('categoryId');
                setSearchParams(searchParams);
              }}
              className={clsx(
                "whitespace-nowrap border-b-2 py-4 px-2 text-base font-bold transition-colors",
                activeTab === 'PRODUCTS' && !categoryId ? "border-accent text-accent" : "border-transparent text-ink-soft hover:text-ink"
              )}
            >
              {tr('storefront.tat_ca_san_pham')}{productsData?.total ?? 0})
            </button>

            <button 
              onClick={() => setActiveTab('POSTS')}
              className={clsx(
                "whitespace-nowrap border-b-2 py-4 px-2 text-base font-bold transition-colors flex items-center gap-1.5",
                activeTab === 'POSTS' ? "border-accent text-accent" : "border-transparent text-ink-soft hover:text-ink"
              )}
            >
              <Rss size={16} />
              <span>{tr('storefront.bai_dang_gian_hang')}{shopPosts.length})</span>
            </button>

            {categoryData?.slice(0, 8).map(cat => (
              <button 
                key={cat.id}
                onClick={() => {
                  setActiveTab('PRODUCTS');
                  searchParams.set('categoryId', String(cat.id));
                  setSearchParams(searchParams);
                }}
                className={clsx(
                  "whitespace-nowrap border-b-2 py-4 px-2 text-base font-medium transition-colors uppercase",
                  activeTab === 'PRODUCTS' && categoryId === String(cat.id) ? "border-accent text-accent" : "border-transparent text-ink-soft hover:text-ink"
                )}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SHOP CONTENT */}
      <div className="mx-auto max-w-7xl px-4 mt-6">
        {activeTab === 'POSTS' ? (
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-lg font-bold text-ink flex items-center gap-2">
                <Rss size={18} className="text-accent" />
                <span>{tr('storefront.bai_dang_tu_gian_hang')}{shopPosts.length})</span>
              </h2>
            </div>

            {isPostsLoading ? (
              <div className="p-12 text-center text-sm text-ink-soft">
                {tr('storefront.dang_tai_bai_viet_cua_gian')}
              </div>
            ) : shopPosts.length === 0 ? (
              <div className="rounded-xl border border-line bg-white p-12 text-center">
                <Rss size={36} className="mx-auto text-ink-soft/40 mb-2" />
                <p className="font-semibold text-sm text-ink">{tr('storefront.gian_hang_chua_co_bai_dang')}</p>
                <p className="text-xs text-ink-soft mt-1">
                  {tr('storefront.hay_nhan_theo_doi_de_nhan')}
                </p>
              </div>
            ) : (
              shopPosts.map((post) => (
                <SellerPostCard key={post.id} post={post} />
              ))
            )}
          </div>
        ) : (
          <>
            {/* GĐ7.7: khuyến mãi đang chạy + bộ sưu tập (thay khối voucher mẫu) */}
            {!categoryId && <ShopPageBlocks shopId={sellerId} />}

            {/* Products Grid */}
            <div className="mb-4 flex items-center justify-between">
               <h2 className="text-lg font-bold text-ink uppercase">
                 {categoryId ? tr('storefront.san_pham_theo_danh_muc') : tr('storefront.goi_y_cho_ban')}
               </h2>
            </div>

            {productsData?.data.length === 0 ? (
              <div className="py-20 text-center text-ink-soft bg-white rounded-lg shadow-sm">
                {tr('storefront.khong_tim_thay_san_pham_nao')}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                {productsData?.data.map((p) => (
                  <ProductCard key={p.id} product={p as any} />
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
          </>
        )}
      </div>
    </div>
  );
}
