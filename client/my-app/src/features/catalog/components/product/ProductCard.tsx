import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Star, Store } from 'lucide-react';
import type { ProductControllerFindAll200DataItem } from '@/api/hooks';
import { formatVND } from '@/utils/format';
import { ProductImage } from '@/components/common/ProductImage';
import { WishlistButton } from './WishlistButton';
import { CompareButton } from '@/features/ai-shopping/components/Compare';
import { FollowButton } from '@/features/feed/components/FollowButton';
import { tr } from '@/lib/i18n';

export function ProductCard({
  product,
}: {
  product: ProductControllerFindAll200DataItem;
}) {
  const navigate = useNavigate();
  const name = product.name;
  const outOfStock = product.skus.every((sku) => sku.stock <= 0);
  const rating = product.reviewSummary?.average ?? 0;
  const reviewCount = product.reviewSummary?.count ?? 0;
  const shopName = product.seller?.shop?.name ?? product.seller?.name;
  const shopId = product.seller?.id;

  const productImage = product.skus.find((k) => k.image)?.image ?? undefined;

  return (
    <div className="card card-lift card--sharp group relative block overflow-hidden bg-white border border-line/50 hover:border-accent/30 transition-colors">
      <Link to={`/products/${product.id}`} className="block">
        {/* Image */}
        <div className="relative aspect-[3/4] overflow-hidden bg-[#fafafa]">
          <ProductImage
            src={productImage}
            alt={name}
            className="h-full w-full transition-transform duration-300 group-hover:scale-[1.05]"
          />

          {/* Out of stock overlay */}
          {outOfStock && (
            <div className="absolute inset-0 grid place-items-center bg-ink/40">
              <span className="rounded-sm bg-white/95 px-2 py-1 text-xs font-bold uppercase tracking-wide text-ink">
                {tr('catalog.het_hang')}
              </span>
            </div>
          )}

          {/* Wishlist button */}
          <WishlistButton
            productId={product.id}
            className="absolute right-1.5 top-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
          />
          {/* So sánh (AI): luôn hiện khi đã chọn, còn lại hiện khi rê chuột */}
          <CompareButton
            compact
            item={{ id: product.id, name, image: productImage ?? null }}
            className="absolute left-1.5 top-1.5 opacity-0 group-hover:opacity-100 aria-pressed:opacity-100 focus-visible:opacity-100"
          />
        </div>

        {/* Info */}
        <div className="p-2">
          <p className="line-clamp-2 min-h-9 text-xs leading-4.5 text-ink">
            {name}
          </p>

          {/* Shop badge & name */}
          {shopName && (
            <div className="mt-1 flex items-center justify-between gap-1 text-[11px] font-medium text-ink-soft">
              <div className="flex items-center gap-1 min-w-0 flex-1">
                <span className="inline-flex items-center gap-0.5 rounded bg-accent/10 px-1 py-0.2 text-[9px] font-bold text-accent shrink-0">
                  <Store size={10} />
                  Shop
                </span>
                <span
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    navigate(`/shop/${shopId}`);
                  }}
                  className="truncate hover:text-accent hover:underline cursor-pointer transition-colors text-[11px]"
                  title={shopName}
                >
                  {shopName}
                </span>
              </div>
              {shopId && (
                <div
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  className="shrink-0 scale-90 origin-right"
                >
                  <FollowButton sellerId={shopId} size="xs" />
                </div>
              )}
            </div>
          )}

          {/* Price row */}
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
            <span
              className={
                outOfStock
                  ? 'tnum text-sm font-bold text-ink-soft line-through'
                  : 'tnum text-sm font-bold text-accent'
              }
            >
              {formatVND(product.price)}
            </span>
          </div>

          {/* Rating & sold */}
          <div className="mt-1.5 flex items-center justify-between">
            {reviewCount > 0 ? (
              <span
                className="flex items-center gap-0.5"
                aria-label={`${rating.toFixed(1)} sao`}
              >
                {Array.from({ length: 5 }, (_, i) => (
                  <Star
                    key={i}
                    size={10}
                    className={
                      i < Math.round(rating)
                        ? 'fill-gold text-gold'
                        : 'text-line-strong'
                    }
                  />
                ))}
                <span className="tnum text-[10px] text-ink-soft ml-0.5">
                  ({reviewCount})
                </span>
              </span>
            ) : (
              <span />
            )}
            {/* "Đã bán 0" là tín hiệu xấu với người mua: chỉ hiện khi đã có lượt bán */}
            {(product.soldCount ?? 0) > 0 && (
              <span className="text-[10px] text-ink-soft tnum">
                {tr('catalog.da_ban')} {(product.soldCount ?? 0).toLocaleString('vi-VN')}
              </span>
            )}
          </div>

          {/* Shop Location / Origin */}
          <div className="mt-2 pt-1.5 border-t border-line/50 flex items-center justify-between text-[10px] text-ink-soft">
            <span className="flex items-center gap-1 truncate text-ink-soft/90">
              <MapPin size={11} className="text-accent shrink-0" />
              <span className="truncate">
                {product.seller?.shop?.pickupAddress
                  ? product.seller!.shop!.pickupAddress.split(',').pop()?.trim()
                  : product.seller?.shop?.pickupProvinceCode === 'HA_NOI'
                    ? tr('catalog.ha_noi')
                    : product.seller?.shop?.pickupProvinceCode === 'DA_NANG'
                      ? tr('catalog.da_nang')
                      : product.seller?.shop?.pickupProvinceCode === 'LAM_DONG'
                        ? tr('catalog.lam_dong')
                        : tr('catalog.tp_ho_chi_minh')}
              </span>
            </span>
          </div>
        </div>
      </Link>
    </div>
  );
}
