import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useWishlist } from '@/features/catalog/hooks/useWishlist';
import { ProductCard } from '@/features/catalog/components/product/ProductCard';
import { tr } from '@/lib/i18n';

export function WishlistPage() {
  const { items, isPending } = useWishlist();

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h1 className="page-title">{tr('catalog.san_pham_yeu_thich')}</h1>
        <span className="text-sm text-ink-soft">
          {items.length > 0 ? tr('catalog.san_pham_2', { length: items.length }) : ''}
        </span>
      </div>

      {isPending ? (
        <div
          className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5"
          aria-hidden
        >
          {Array.from({ length: 10 }, (_, i) => (
            <div key={i} className="animate-pulse">
              <div className="aspect-square rounded-lg bg-paper-emit" />
              <div className="mt-2 h-3 w-4/5 rounded bg-paper-emit" />
              <div className="mt-2 h-4 w-1/2 rounded bg-paper-emit" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-4 flex flex-col items-center gap-4 rounded-xl border border-dashed border-line-strong bg-white px-6 py-20 text-center shadow-[var(--shadow-card)]">
          <div className="relative">
            <span className="grid h-20 w-20 place-items-center rounded-full bg-accent-soft text-accent">
              <Heart size={34} aria-hidden />
            </span>
            <span className="absolute -right-1 -top-1 grid h-7 w-7 place-items-center rounded-full bg-gold text-white">
              <Heart size={13} className="fill-current" aria-hidden />
            </span>
          </div>
          <p className="text-lg font-bold text-ink">
            {tr('catalog.danh_sach_yeu_thich_dang_trong')}
          </p>
          <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
            {tr('catalog.nhan_vao_bieu_tuong_trai_tim')}
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-3">
            <Link to="/store" className="btn btn--primary">
              {tr('catalog.kham_pha_san_pham')}
            </Link>
            <Link to="/" className="btn btn--ghost">
              {tr('catalog.ve_trang_chu')}
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {items.map((item) => (
            <ProductCard key={item.id} product={item.product} />
          ))}
        </div>
      )}
    </div>
  );
}
