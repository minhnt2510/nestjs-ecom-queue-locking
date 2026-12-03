import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronRight, Menu } from 'lucide-react';
import clsx from 'clsx';
import { useCategoryControllerFindAll } from '@/api/hooks';
import type { CategoryControllerFindAll200Item } from '@/api/hooks';
import { tr } from '@/lib/i18n';

const NAV_LINKS: Array<{ to: string; label: string }> = [
  { to: '/', label: tr('app.bang_tin') },
  { to: '/store', label: tr('app.san_mua_sam') },
  { to: '/shops', label: tr('app.gian_hang') },
  { to: '/events/voucher', label: tr('app.uu_dai') },
];

/** Nút "Tất cả danh mục": danh mục cha bên trái, rê chuột để xem danh mục con bên phải. */
function CategoryMenu() {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const { data: categories = [] } = useCategoryControllerFindAll({
    query: { select: (res) => res.data },
  });

  const { parents, childrenOf } = useMemo(() => {
    const byName = (a: CategoryControllerFindAll200Item, b: CategoryControllerFindAll200Item) =>
      (a.name ?? '').localeCompare(b.name ?? '', 'vi');
    const map = new Map<number, CategoryControllerFindAll200Item[]>();
    for (const c of categories) {
      if (c.parentId) map.set(c.parentId, [...(map.get(c.parentId) ?? []), c]);
    }
    for (const list of map.values()) list.sort(byName);
    return { parents: categories.filter((c) => !c.parentId).sort(byName), childrenOf: map };
  }, [categories]);

  // Đóng menu khi chuyển trang hoặc bấm ra ngoài.
  useEffect(() => setOpen(false), [location]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const active = parents.find((p) => p.id === activeId) ?? parents[0];
  const children = active ? childrenOf.get(active.id) ?? [] : [];

  return (
    <div ref={ref} className="relative w-[240px] shrink-0" onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        onMouseEnter={() => setOpen(true)}
        aria-expanded={open}
        className="flex w-full items-center gap-2.5 bg-accent px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-accent-strong"
      >
        <Menu size={16} aria-hidden />
        {tr('app.tat_ca_danh_muc')}
        <ChevronDown size={14} className={clsx('ml-auto transition-transform', open && 'rotate-180')} aria-hidden />
      </button>

      {open && parents.length > 0 && (
        <div className="absolute left-0 top-full z-50 flex min-h-[320px] w-[640px] overflow-hidden rounded-b-xl border border-line/60 bg-white shadow-xl">
          <ul className="w-[240px] shrink-0 border-r border-line/50 py-2">
            {parents.map((p) => (
              <li key={p.id}>
                <Link
                  to={`/store?categoryId=${p.id}`}
                  onMouseEnter={() => setActiveId(p.id)}
                  className={clsx(
                    'flex items-center justify-between px-4 py-2 text-sm transition-colors',
                    active?.id === p.id ? 'bg-paper-emit font-semibold text-accent' : 'text-ink hover:text-accent',
                  )}
                >
                  <span className="truncate">{p.name}</span>
                  {(childrenOf.get(p.id)?.length ?? 0) > 0 && (
                    <ChevronRight size={14} className="shrink-0 text-ink-soft" aria-hidden />
                  )}
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex-1 p-5">
            {active && (
              <>
                <Link to={`/store?categoryId=${active.id}`} className="text-base font-bold text-ink hover:text-accent">
                  {active.name}
                </Link>
                {children.length > 0 ? (
                  <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
                    {children.map((c) => (
                      <Link
                        key={c.id}
                        to={`/store?categoryId=${c.id}`}
                        className="truncate text-sm text-ink-soft transition-colors hover:text-accent"
                      >
                        {c.name}
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-ink-soft">{tr('app.xem_tat_ca_san_pham_trong')}</p>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function NavigationMenu() {
  const { pathname } = useLocation();
  const isActive = (to: string) => (to === '/' ? pathname === '/' || pathname === '/feed' : pathname.startsWith(to));

  return (
    <div className="hidden border-t border-line/20 bg-paper md:block">
      <div className="mx-auto flex max-w-7xl items-center px-4">
        <CategoryMenu />
        <nav className="ml-2 flex items-center" aria-label={tr('app.dieu_huong_chinh')}>
          {NAV_LINKS.map((link) => {
            const active = isActive(link.to);
            return (
              <Link
                key={link.to}
                to={link.to}
                className={clsx(
                  'relative px-4 py-2.5 text-sm font-semibold transition-colors',
                  active
                    ? 'text-accent after:absolute after:bottom-0 after:left-3 after:right-3 after:h-[2px] after:rounded-full after:bg-accent'
                    : 'text-ink-soft hover:text-ink',
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
