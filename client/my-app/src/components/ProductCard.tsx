import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import type { ProductControllerFindAll200DataItem } from '../api/hooks';
import { discountPercent, formatVND, pickName } from '../lib/format';
import { ProductImage } from './ProductImage';
import { WishlistButton } from './WishlistButton';

export function ProductCard({
  product,
}: {
  product: ProductControllerFindAll200DataItem;
}) {
  const name = pickName(product.translations) ?? product.sku;
  const discount = discountPercent(product.basePrice, product.virtualPrice);
  const outOfStock = product.skus.every((sku) => sku.stock <= 0);
  const rating = product.reviewSummary?.average ?? 0;
  const reviewCount = product.reviewSummary?.count ?? 0;

  return (
    <div className="card card-lift group relative block overflow-hidden bg-white border border-line/50 hover:border-[#ee4d2d]/40 transition-colors rounded-md">
      <Link to={`/products/${product.id}`} className="block">
        {/* Image */}
        <div className="relative aspect-square overflow-hidden bg-paper-emit">
          <ProductImage
            alt={name}
            className="h-full w-full transition-transform duration-300 group-hover:scale-[1.05]"
          />

          {/* Discount badge */}
          {discount > 0 && (
            <span className="absolute top-0 left-0 bg-[#ee4d2d] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-br-md">
              -{discount}%
            </span>
          )}

          {/* Out of stock overlay */}
          {outOfStock && (
            <div className="absolute inset-0 grid place-items-center bg-ink/40">
              <span className="rounded-sm bg-white/95 px-2 py-1 text-xs font-bold uppercase tracking-wide text-ink">
                Hết hàng
              </span>
            </div>
          )}

          {/* Wishlist button */}
          <WishlistButton
            productId={product.id}
            className="absolute right-1.5 top-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
          />
        </div>

        {/* Info */}
        <div className="p-2">
          <p className="line-clamp-2 min-h-9 text-xs leading-4.5 text-ink">
            {name}
          </p>

          {/* Price row */}
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
            <span
              className={
                outOfStock
                  ? 'tnum text-sm font-bold text-ink-soft line-through'
                  : 'tnum text-sm font-bold text-[#ee4d2d]'
              }
            >
              {formatVND(product.virtualPrice)}
            </span>
            {discount > 0 && (
              <span className="tnum text-[11px] text-ink-soft line-through">
                {formatVND(product.basePrice)}
              </span>
            )}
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
                        ? 'fill-[#f6a609] text-[#f6a609]'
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
            <span className="text-[10px] text-ink-soft tnum">
              Đã bán {product.skus.reduce((a, s) => a + Math.max(0, 100 - s.stock), 0)}
            </span>
          </div>

          {/* Brand tag */}
          {product.brand && (
            <span className="mt-1 inline-block rounded bg-orange-50 px-1.5 py-0.5 text-[10px] font-medium text-[#ee4d2d] leading-none">
              {pickName(product.brand.translations) ?? ''}
            </span>
          )}
        </div>
      </Link>
    </div>
  );
}
