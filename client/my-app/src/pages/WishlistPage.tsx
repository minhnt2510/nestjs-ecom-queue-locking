import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useWishlist } from '../lib/useWishlist';
import { ProductCard } from '../components/ProductCard';

export function WishlistPage() {
  const { items, isPending } = useWishlist();

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h1 className="page-title">Sản phẩm yêu thích</h1>
        <span className="text-sm text-ink-soft">
          {items.length > 0 ? `${items.length} sản phẩm` : ''}
        </span>
      </div>

      {isPending ? (
        <p className="mt-6 text-sm text-ink-soft">Đang tải…</p>
      ) : items.length === 0 ? (
        <div className="mt-4 flex flex-col items-center gap-4 rounded-lg bg-white px-6 py-24 text-center shadow-[var(--shadow-card)]">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-accent-soft text-accent">
            <Heart size={28} aria-hidden />
          </span>
          <p className="text-base font-bold text-ink">
            Chưa có sản phẩm yêu thích
          </p>
          <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
            Nhấn vào biểu tượng trái tim trên sản phẩm để lưu lại và mua sau.
          </p>
          <Link
            to="/products"
            className="mt-1 rounded-md bg-accent px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-strong"
          >
            Khám phá sản phẩm
          </Link>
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
