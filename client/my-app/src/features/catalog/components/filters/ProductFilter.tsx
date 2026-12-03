import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { ChevronDown, ChevronRight, SlidersHorizontal, Star } from 'lucide-react';
import type {
  BrandControllerFindAll200Item,
  CategoryControllerFindAll200Item,
} from '@/api/hooks';
import { useShopsControllerSearchShops } from '@/api/hooks';
import { tr } from '@/lib/i18n';

const BRAND_SHOW = 6;
const PARENT_SHOW = 6;
const CHILD_SHOW = 8;

export function ProductFilter({
  brands,
  parentCategories,
  childrenByParent,
  categoryId,
  brandId,
  hasFilters,
  onFilter,
  onClearAll,
}: {
  brands: BrandControllerFindAll200Item[];
  parentCategories: CategoryControllerFindAll200Item[];
  childrenByParent: Map<number, CategoryControllerFindAll200Item[]>;
  categoryId: string | null;
  brandId: string | null;
  hasFilters: boolean;
  onFilter: (key: string, value: string | null) => void;
  onClearAll: () => void;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    category: true,
    brand: true,
    shop: true,
    price: true,
    rating: true,
  });
  const [showAllBrands, setShowAllBrands] = useState(false);
  const [showAllShops, setShowAllShops] = useState(false);
  const [showAllParents, setShowAllParents] = useState(false);
  const [expandedChildLists, setExpandedChildLists] = useState<Set<number>>(
    new Set(),
  );

  const { data: shops = [] } = useShopsControllerSearchShops(
    { keyword: '' },
    { query: { select: (res: any) => res.data } }
  );
  const sellerId = searchParams.get('sellerId');

  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') ?? '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') ?? '');

  useEffect(() => {
    setMinPrice(searchParams.get('minPrice') ?? '');
    setMaxPrice(searchParams.get('maxPrice') ?? '');
  }, [searchParams]);

  const filterCount = [
    brandId,
    categoryId,
    sellerId,
    searchParams.get('minPrice'),
    searchParams.get('maxPrice'),
    searchParams.get('minRating'),
    searchParams.get('keyword'),
  ].filter(Boolean).length;

  // tự mở nhánh chứa danh mục đang chọn (cha đang chọn thì mở chính nó)
  const autoExpanded = useMemo(() => {
    const ids = new Set<number>();
    if (categoryId) {
      const selected = parentCategories
        .flatMap((p) => [p, ...(childrenByParent.get(p.id) ?? [])])
        .find((c) => c.id === Number(categoryId));
      if (selected) ids.add(selected.parentId ?? selected.id);
    }
    return ids;
  }, [categoryId, parentCategories, childrenByParent]);
  const isCategoryExpanded = (id: number) => autoExpanded.has(id);
  // đang chọn danh mục: hiện toàn bộ nhóm cha để luôn thấy nhánh đang chọn
  const visibleParents =
    !categoryId && !showAllParents
      ? parentCategories.slice(0, PARENT_SHOW)
      : parentCategories;

  const applyPrice = () => {
    const next = new URLSearchParams(searchParams);
    if (minPrice.trim()) next.set('minPrice', minPrice.trim());
    else next.delete('minPrice');
    if (maxPrice.trim()) next.set('maxPrice', maxPrice.trim());
    else next.delete('maxPrice');
    next.delete('page');
    setSearchParams(next);
  };

  return (
    <>
      {/* nút mở bộ lọc (mobile) */}
      <button
        type="button"
        className="btn btn--ghost lg:hidden"
        onClick={() => setMobileFilterOpen((v) => !v)}
        aria-expanded={mobileFilterOpen}
      >
        <SlidersHorizontal size={15} aria-hidden />
        {mobileFilterOpen ? tr('catalog.dong_bo_loc') : tr('catalog.bo_loc')}
        {hasFilters && (
          <span className="tnum ml-1 rounded-sm bg-accent px-1.5 py-0.5 text-[10px] font-bold text-white">
            {filterCount}
          </span>
        )}
      </button>

      {/* filter rail */}
      <aside
        className={clsx(
          'min-w-0 rounded-lg bg-white p-4 shadow-[var(--shadow-card)] lg:sticky lg:top-32 lg:max-h-[calc(100svh-9rem)] lg:overflow-y-auto',
          mobileFilterOpen ? 'block' : 'hidden lg:block',
        )}
      >
        <FilterSection
          title={tr('catalog.danh_muc')}
          open={openSections.category}
          onToggle={() =>
            setOpenSections((s) => ({ ...s, category: !s.category }))
          }
        >
          <button
            type="button"
            onClick={() => onFilter('categoryId', null)}
            aria-pressed={!categoryId}
            className={clsx(
              'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-paper-emit',
              !categoryId
                ? 'font-semibold text-accent'
                : 'text-ink-soft hover:text-ink',
            )}
          >
            <span
              className={clsx(
                'grid h-4 w-4 flex-shrink-0 place-items-center rounded-full border',
                !categoryId ? 'border-accent' : 'border-line-strong',
              )}
            >
              {!categoryId && <span className="h-2 w-2 rounded-full bg-accent" />}
            </span>
            <span className="truncate">{tr('catalog.tat_ca_danh_muc')}</span>
          </button>
          {visibleParents.map((parent) => {
            const name = parent.name ?? tr('catalog.danh_muc_2', { id: parent.id });
            const children = childrenByParent.get(parent.id) ?? [];
            const open = isCategoryExpanded(parent.id);
            const active = String(parent.id) === categoryId;
            // đang chọn con bị cắt ở giới hạn thì tự mở hết danh mục con
            const selectedChildHidden = children
              .slice(CHILD_SHOW)
              .some((c) => String(c.id) === categoryId);
            const showAllChildren =
              expandedChildLists.has(parent.id) || selectedChildHidden;
            const visibleChildren = showAllChildren
              ? children
              : children.slice(0, CHILD_SHOW);
            return (
              <div key={parent.id}>
                <button
                  type="button"
                  onClick={() => onFilter('categoryId', String(parent.id))}
                  aria-expanded={open}
                  className={clsx(
                    'flex w-full items-center gap-1.5 rounded-md px-1.5 py-1.5 text-left text-sm transition-colors hover:bg-paper-emit',
                    active
                      ? 'font-semibold text-accent'
                      : 'text-ink hover:text-accent',
                  )}
                >
                  <ChevronRight
                    size={14}
                    className={clsx(
                      'flex-shrink-0 text-ink-soft transition-transform',
                      open && 'rotate-90',
                    )}
                    aria-hidden
                  />
                  <span className="truncate">{name}</span>
                </button>
                {open && (
                  <div className="ml-4 flex flex-col border-l border-line pl-2">
                    {visibleChildren.map((child) => {
                      const childActive = String(child.id) === categoryId;
                      return (
                        <button
                          key={child.id}
                          type="button"
                          onClick={() =>
                            onFilter(
                              'categoryId',
                              childActive ? null : String(child.id),
                            )
                          }
                          aria-pressed={childActive}
                          className={clsx(
                            'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-paper-emit',
                            childActive
                              ? 'font-semibold text-accent'
                              : 'text-ink-soft hover:text-ink',
                          )}
                        >
                          <span
                            className={clsx(
                              'grid h-4 w-4 flex-shrink-0 place-items-center rounded-full border',
                              childActive ? 'border-accent' : 'border-line-strong',
                            )}
                          >
                            {childActive && (
                              <span className="h-2 w-2 rounded-full bg-accent" />
                            )}
                          </span>
                          <span className="truncate">
                            {child.name ?? tr('catalog.danh_muc_2', { id: child.id })}
                          </span>
                        </button>
                      );
                    })}
                    {children.length > CHILD_SHOW && !selectedChildHidden && (
                      <button
                        type="button"
                        className="mt-1 self-start rounded-md px-2 py-1 text-xs font-semibold text-accent transition-opacity hover:opacity-80"
                        onClick={() => {
                          setExpandedChildLists((prev) => {
                            const next = new Set(prev);
                            if (next.has(parent.id)) next.delete(parent.id);
                            else next.add(parent.id);
                            return next;
                          });
                        }}
                      >
                        {showAllChildren
                          ? tr('catalog.thu_gon')
                          : tr('catalog.them', { v: children.length - CHILD_SHOW })}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {!categoryId && parentCategories.length > PARENT_SHOW && (
            <button
              type="button"
              className="mt-1 self-start rounded-md px-2 py-1 text-xs font-semibold text-accent transition-opacity hover:opacity-80"
              onClick={() => setShowAllParents((v) => !v)}
            >
              {showAllParents
                ? tr('catalog.thu_gon')
                : tr('catalog.them', { v: parentCategories.length - PARENT_SHOW })}
            </button>
          )}
        </FilterSection>

        <FilterSection
          title={tr('catalog.thuong_hieu')}
          open={openSections.brand}
          onToggle={() =>
            setOpenSections((s) => ({ ...s, brand: !s.brand }))
          }
        >
          {brands
            .slice(0, showAllBrands ? undefined : BRAND_SHOW)
            .map((brand) => {
              const active = String(brand.id) === brandId;
              return (
                <FilterOption
                  key={brand.id}
                  label={brand.name ?? `Brand ${brand.id}`}
                  active={active}
                  onClick={() =>
                    onFilter('brandId', active ? null : String(brand.id))
                  }
                />
              );
            })}
          {brands.length > BRAND_SHOW && (
            <button
              type="button"
              className="mt-1 self-start rounded-md px-2 py-1 text-xs font-semibold text-accent transition-opacity hover:opacity-80"
              onClick={() => setShowAllBrands((v) => !v)}
            >
              {showAllBrands
                ? tr('catalog.thu_gon')
                : tr('catalog.them', { v: brands.length - BRAND_SHOW })}
            </button>
          )}
        </FilterSection>

        {shops.length > 0 && (
          <FilterSection
            title={tr('catalog.gian_hang')}
            open={openSections.shop}
            onToggle={() =>
              setOpenSections((s) => ({ ...s, shop: !s.shop }))
            }
          >
            {shops
              .slice(0, showAllShops ? undefined : 6)
              .map((shop: any) => {
                const active = String(shop.id) === sellerId;
                return (
                  <FilterOption
                    key={shop.id}
                    label={shop.shopName || `Shop #${shop.id}`}
                    active={active}
                    onClick={() =>
                      onFilter('sellerId', active ? null : String(shop.id))
                    }
                  />
                );
              })}
            {shops.length > 6 && (
              <button
                type="button"
                className="mt-1 self-start rounded-md px-2 py-1 text-xs font-semibold text-accent transition-opacity hover:opacity-80"
                onClick={() => setShowAllShops((v) => !v)}
              >
                {showAllShops ? tr('catalog.thu_gon') : tr('catalog.them', { v: shops.length - 6 })}
              </button>
            )}
          </FilterSection>
        )}

        <FilterSection
          title={tr('catalog.khoang_gia')}
          open={openSections.price}
          onToggle={() =>
            setOpenSections((s) => ({ ...s, price: !s.price }))
          }
        >
          <div className="flex w-full items-center gap-2">
            <input
              className="input min-w-0 flex-1"
              type="number"
              min={0}
              placeholder={tr('catalog.toi_thieu')}
              aria-label={tr('catalog.gia_toi_thieu')}
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
            />
            <span className="text-ink-soft">–</span>
            <input
              className="input min-w-0 flex-1"
              type="number"
              min={0}
              placeholder={tr('catalog.toi_da')}
              aria-label={tr('catalog.gia_toi_da')}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
            />
          </div>
          <button
            className="btn btn--ghost btn--sm mt-3 w-full"
            onClick={applyPrice}
          >
            {tr('catalog.ap_dung')}
          </button>
        </FilterSection>

        <FilterSection
          title={tr('catalog.danh_gia')}
          open={openSections.rating}
          onToggle={() =>
            setOpenSections((s) => ({ ...s, rating: !s.rating }))
          }
        >
          {[5, 4, 3].map((star) => {
            const active = searchParams.get('minRating') === String(star);
            return (
              <button
                key={star}
                type="button"
                aria-pressed={active}
                onClick={() => onFilter('minRating', active ? null : String(star))}
                className={clsx(
                  'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-paper-emit',
                  active ? 'font-semibold text-accent' : 'text-ink-soft hover:text-ink',
                )}
              >
                <span className="flex" aria-hidden>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star
                      key={i}
                      size={13}
                      className={i <= star ? 'fill-gold text-gold' : 'text-line-strong'}
                    />
                  ))}
                </span>
                {star === 5 ? '5 sao' : tr('catalog.tu_sao', { star: star })}
              </button>
            );
          })}
        </FilterSection>

        {hasFilters && (
          <button
            className="mt-4 w-full text-center text-xs font-semibold text-accent transition-opacity hover:opacity-80"
            onClick={onClearAll}
          >
            {tr('catalog.xoa_tat_ca_bo_loc')}
          </button>
        )}
      </aside>
    </>
  );
}

function FilterSection({
  title,
  open,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="border-t border-line py-4 first:border-t-0 first:pt-0">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-2 text-left"
        onClick={onToggle}
        aria-expanded={open}
      >
        <h2 className="text-sm font-bold text-ink">{title}</h2>
        <ChevronDown
          size={15}
          className={clsx(
            'flex-shrink-0 text-ink-soft transition-transform',
            open && 'rotate-180',
          )}
          aria-hidden
        />
      </button>
      {open && <div className="mt-2 flex flex-col">{children}</div>}
    </div>
  );
}

function FilterOption({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={clsx(
        'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-paper-emit',
        active ? 'font-semibold text-accent' : 'text-ink-soft hover:text-ink',
      )}
      aria-pressed={active}
      onClick={onClick}
    >
      <span
        className={clsx(
          'grid h-4 w-4 flex-shrink-0 place-items-center rounded-full border',
          active ? 'border-accent' : 'border-line-strong',
        )}
      >
        {active && <span className="h-2 w-2 rounded-full bg-accent" />}
      </span>
      <span className="truncate">{label}</span>
    </button>
  );
}
