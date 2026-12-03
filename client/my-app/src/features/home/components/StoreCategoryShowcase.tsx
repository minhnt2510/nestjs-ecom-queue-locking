import { Link } from 'react-router-dom';
import { ChevronRight, LayoutGrid } from 'lucide-react';
import { useProductControllerFindAll } from '@/api/hooks';
import type { CategoryControllerFindAll200Item } from '@/api/hooks';
import { ProductImage } from '@/components/common/ProductImage';
import { tr } from '@/lib/i18n';

const TILE_COUNT = 6;

/** Ô danh mục: tên, số sản phẩm và 3 ảnh sản phẩm thật của danh mục đó. */
function CategoryTile({ category }: { category: CategoryControllerFindAll200Item }) {
  const { data } = useProductControllerFindAll(
    { categoryId: category.id, page: 1, limit: 3, sortBy: 'createdAt', order: 'desc' },
    { query: { select: (res) => res.data } },
  );
  const images = (data?.data ?? []).map((p) => p.skus.find((k) => k.image)?.image ?? undefined);

  return (
    <Link
      to={`/store?categoryId=${category.id}`}
      className="group flex flex-col rounded-xl border border-line/50 bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-md"
    >
      <span className="text-xs text-ink-soft">{tr('home.danh_muc')}</span>
      <span className="mt-0.5 line-clamp-1 font-bold text-ink group-hover:text-accent">{category.name}</span>
      <span className="text-xs text-ink-soft">{data ? tr('home.san_pham', { total: data.total }) : '…'}</span>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="aspect-square overflow-hidden rounded-lg bg-paper-emit">
            {images[i] && (
              <ProductImage
                src={images[i]}
                alt=""
                className="h-full w-full transition-transform duration-300 group-hover:scale-105"
              />
            )}
          </div>
        ))}
      </div>
    </Link>
  );
}

/** Danh mục thật của sàn: cột danh sách bên trái, các ô danh mục kèm ảnh sản phẩm bên phải. */
export function StoreCategoryShowcase({ categories }: { categories: CategoryControllerFindAll200Item[] }) {
  const parents = categories.filter((c) => !c.parentId);
  if (parents.length === 0) return null;

  return (
    <section className="mx-auto mt-8 max-w-7xl px-4" aria-labelledby="store-categories">
      <h2 id="store-categories" className="text-lg font-bold text-ink">
        {tr('home.mua_theo_danh_muc')}
      </h2>
      <div className="mt-3 grid gap-4 lg:grid-cols-[240px_1fr]">
        <nav className="hidden rounded-xl border border-line/50 bg-white py-2 lg:block" aria-label={tr('home.danh_muc_san_pham')}>
          {parents.slice(0, 12).map((c) => (
            <Link
              key={c.id}
              to={`/store?categoryId=${c.id}`}
              className="flex items-center justify-between px-4 py-2 text-sm text-ink transition-colors hover:bg-paper-emit hover:text-accent"
            >
              <span className="truncate">{c.name}</span>
              <ChevronRight size={14} className="shrink-0 text-ink-soft" aria-hidden />
            </Link>
          ))}
          <a
            href="#store-results"
            className="mt-1 flex items-center gap-2 border-t border-line/50 px-4 pt-3 text-sm font-semibold text-accent"
          >
            <LayoutGrid size={14} aria-hidden /> {tr('home.xem_tat_ca_san_pham')}
          </a>
        </nav>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {parents.slice(0, TILE_COUNT).map((c) => (
            <CategoryTile key={c.id} category={c} />
          ))}
        </div>
      </div>
    </section>
  );
}
