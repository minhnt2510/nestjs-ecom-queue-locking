import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { pickName } from '../../lib/format';

export function HomeBrandGrid({
  brands,
}: {
  brands: Array<{ id: number; translations: Array<{ languageId: string; name: string }> }>;
}) {
  if (!brands.length) return null;

  return (
    <section className="mt-4 bg-white rounded-xl shadow-sm border border-line/50 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-line/60">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink">
          Thương Hiệu Nổi Bật
        </h2>
        <Link
          to="/products"
          className="flex items-center gap-1 text-xs text-[#ee4d2d] hover:opacity-80 font-medium"
        >
          Xem tất cả <ArrowRight size={13} />
        </Link>
      </div>
      <div className="flex overflow-x-auto snap-x gap-3 p-4 no-scrollbar">
        {brands.map((brand) => {
          const name = pickName(brand.translations) ?? `Brand ${brand.id}`;
          const initials = name.slice(0, 2).toUpperCase();
          return (
            <Link
              key={brand.id}
              to={`/products?brandId=${brand.id}`}
              className="snap-start shrink-0 flex flex-col items-center gap-2 w-20 group"
            >
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-orange-100 to-orange-200 flex items-center justify-center text-[#ee4d2d] font-extrabold text-lg border-2 border-orange-200 group-hover:border-[#ee4d2d] transition-colors shadow-sm">
                {initials}
              </div>
              <span className="text-[11px] text-center text-ink-soft font-medium line-clamp-2 group-hover:text-[#ee4d2d] transition-colors leading-tight">
                {name}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
