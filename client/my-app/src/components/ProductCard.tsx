import { Link } from 'react-router-dom';
import { ImageIcon } from 'lucide-react';
import type { ProductControllerFindAll200DataItem } from '../api/hooks';
import { formatVND, firstImage, pickName } from '../lib/format';

export function ProductCard({
  product,
}: {
  product: ProductControllerFindAll200DataItem;
}) {
  const name = pickName(product.translations) ?? product.sku;
  const brand = pickName(product.brand.translations);
  const image = firstImage(product.skus[0]?.images);
  const discount =
    product.virtualPrice < product.basePrice
      ? Math.round((1 - product.virtualPrice / product.basePrice) * 100)
      : 0;

  return (
    <Link
      to={`/products/${product.id}`}
      className="card-hairline card-lift group flex flex-col overflow-hidden"
    >
      <div className="relative aspect-square overflow-hidden">
        {image ? (
          <img
            src={image}
            alt={name}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-paper-emit">
            <ImageIcon size={24} className="text-ink-soft/60" aria-hidden />
            <span className="eyebrow text-ink-soft/60">ảnh mô phỏng</span>
          </div>
        )}
        {discount > 0 && (
          <span className="badge badge--active absolute left-3 top-3 bg-paper">
            giảm {discount}%
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="eyebrow">{brand ?? 'thương hiệu'}</p>
        <p className="mt-2 line-clamp-2 text-sm leading-snug group-hover:text-accent">
          {name}
        </p>
        <div className="mt-3 flex flex-wrap items-baseline gap-2">
          <span className="font-mono text-base font-semibold">
            {formatVND(product.virtualPrice)}
          </span>
          {discount > 0 && (
            <span className="text-xs text-ink-soft line-through">
              {formatVND(product.basePrice)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
