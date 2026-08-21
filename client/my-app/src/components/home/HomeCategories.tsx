import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { pickName } from '../../lib/format';

const CAT_EMOJIS = [
  '👗', '📱', '💻', '👟', '🎒', '⌚', '📷', '🎮',
  '🏠', '🌿', '👶', '🐾', '📚', '🍎', '🚗', '💄',
  '🔧', '⚽', '🎵', '🎁',
];

export function HomeCategories({ categories }: { categories: Array<{ id: number; parentCategoryId: number | null; translations: Array<{ languageId: string; name: string }> }> }) {
  const topCats = categories.slice(0, 20);

  return (
    <section className="mt-4 bg-white rounded-xl shadow-sm border border-line/50 overflow-hidden">
      {/* header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-line/60">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink">
          Danh Mục
        </h2>
        <Link
          to="/products"
          className="flex items-center gap-1 text-xs text-[#ee4d2d] hover:opacity-80 transition-opacity font-medium"
        >
          Xem tất cả <ArrowRight size={13} />
        </Link>
      </div>

      {/* grid */}
      <div className="grid grid-cols-5 md:grid-cols-10">
        {topCats.map((cat, idx) => (
          <Link
            key={cat.id}
            to={`/products?categoryId=${cat.id}`}
            className="flex flex-col items-center gap-2 py-4 px-2 hover:bg-orange-50 transition-colors group border-r border-b border-line/40 last:border-r-0"
          >
            <div className="w-14 h-14 rounded-full bg-orange-50 group-hover:bg-orange-100 flex items-center justify-center text-2xl transition-colors shadow-sm">
              {CAT_EMOJIS[idx % CAT_EMOJIS.length]}
            </div>
            <span className="text-[11px] text-center leading-tight text-ink-soft group-hover:text-[#ee4d2d] transition-colors font-medium line-clamp-2 min-h-[28px]">
              {pickName(cat.translations) ?? `Danh mục ${cat.id}`}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
