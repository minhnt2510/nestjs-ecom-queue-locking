import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import type { ProductControllerFindAll200DataItem } from '../api/hooks';
import { discountPercent, formatVND, firstImage, pickName } from '../lib/format';
import { ProductImage } from './ProductImage';
import { WishlistButton } from './WishlistButton';

export function ProductCard({
  product,
}: {
  product: ProductControllerFindAll200DataItem;
}) {
  const name = pickName(product.translations) ?? product.sku;
  const image = firstImage(product.skus[0]?.images);
  const discount = discountPercent(product.basePrice, product.virtualPrice);
  const outOfStock = product.skus.every((sku) => sku.stock <= 0);
  const rating = product.reviewSummary?.average ?? 0;
  const reviewCount = product.reviewSummary?.count ?? 0;

  return (
    <div className="card card-lift group relative block overflow-hidden">
      <Link to={`/products/${product.id}`} className="block">
        <div className="relative aspect-square overflow-hidden bg-paper-emit">
          <ProductImage
            src={image}
            alt={name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          {discount > 0 && (
            <span className="absolute left-2 top-2 rounded-sm bg-accent px-1.5 py-0.5 text-[11px] font-bold text-white">
              −{discount}%
            </span>
          )}
          {outOfStock && (
            <div className="absolute inset-0 grid place-items-center bg-ink/40">
              <span className="rounded-sm bg-white/95 px-2 py-1 text-xs font-bold uppercase tracking-wide text-ink">
                Hết hàng
              </span>
            </div>
          )}
        </div>
        <div className="p-3">
          <p className="line-clamp-2 min-h-10 text-sm leading-5 text-ink">
            {name}
          </p>
          {reviewCount > 0 && (
            <p className="mt-1.5 flex items-center gap-1.5" aria-label={`${rating.toFixed(1)} sao, ${reviewCount} đánh giá`}>
              <span className="flex items-center gap-0.5" aria-hidden>
                {Array.from({ length: 5 }, (_, i) => (
                  <Star
                    key={i}
                    size={11}
                    className={
                      i < Math.round(rating)
                        ? 'fill-gold text-gold'
                        : 'text-line-strong'
                    }
                  />
                ))}
              </span>
              <span className="tnum text-[11px] text-ink-soft">
                {rating.toFixed(1)} ({reviewCount})
              </span>
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span
              className={
                outOfStock
                  ? 'tnum text-base font-bold text-ink-soft line-through'
                  : 'tnum text-base font-bold text-accent'
              }
            >
              {formatVND(product.virtualPrice)}
            </span>
            {discount > 0 && (
              <span className="tnum text-xs text-ink-soft line-through">
                {formatVND(product.basePrice)}
              </span>
            )}
          </div>
        </div>
      </Link>
      <WishlistButton
        productId={product.id}
        className="absolute right-2 top-2"
      />
    </div>
  );
}
