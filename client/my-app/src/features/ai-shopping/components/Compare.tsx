import type { MouseEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import clsx from 'clsx';
import { GitCompareArrows, X } from 'lucide-react';
import { ProductImage } from '@/components/common/ProductImage';
import { compareStore, useCompare, COMPARE_MAX, type CompareItem } from '../store';

/** Nút thêm/bỏ khỏi danh sách so sánh. `compact` = nút tròn nổi trên thẻ sản phẩm. */
export function CompareButton({ item, compact = false, className }: { item: CompareItem; compact?: boolean; className?: string }) {
  const list = useCompare();
  const active = list.some((c) => c.id === item.id);
  const onClick = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    compareStore.toggle(item);
  };
  if (compact)
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        title={active ? 'Bỏ khỏi so sánh' : 'Thêm vào so sánh'}
        className={clsx(
          'grid h-8 w-8 cursor-pointer place-items-center rounded-full border shadow-sm backdrop-blur transition-all',
          active ? 'border-ink bg-ink text-gold' : 'border-white/70 bg-white/90 text-ink hover:bg-white',
          className,
        )}
      >
        <GitCompareArrows size={14} aria-hidden />
      </button>
    );
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        'inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-2 text-sm font-semibold transition-colors',
        active ? 'border-ink bg-ink text-white' : 'border-line-strong bg-white text-ink hover:border-ink',
        className,
      )}
    >
      <GitCompareArrows size={15} aria-hidden />
      {active ? 'Đã thêm so sánh' : 'So sánh'}
    </button>
  );
}

/** Thanh nổi ở đáy màn hình khi đã chọn sản phẩm để so sánh. */
export function CompareBar() {
  const list = useCompare();
  const { pathname } = useLocation();
  if (!list.length || pathname.startsWith('/compare') || pathname.startsWith('/seller') || pathname.startsWith('/admin')) return null;
  const ready = list.length >= 2;
  return (
    <div className="fixed inset-x-0 bottom-4 z-[300] flex justify-center px-3">
      <div className="flex w-full max-w-2xl items-center gap-3 rounded-xl border border-line-strong bg-paper/95 p-2.5 shadow-[var(--shadow-lift)] backdrop-blur">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {Array.from({ length: COMPARE_MAX }).map((_, i) => {
            const item = list[i];
            return item ? (
              <div key={item.id} className="group relative h-12 w-12 shrink-0 overflow-hidden rounded-md border border-line bg-white" title={item.name}>
                <ProductImage src={item.image ?? undefined} alt={item.name} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => compareStore.remove(item.id)}
                  className="absolute right-0.5 top-0.5 grid h-4 w-4 cursor-pointer place-items-center rounded-full bg-ink/80 text-white opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
                  aria-label={`Bỏ ${item.name}`}
                >
                  <X size={10} />
                </button>
              </div>
            ) : (
              <div key={`empty-${i}`} className="grid h-12 w-12 shrink-0 place-items-center rounded-md border border-dashed border-line-strong text-[10px] text-ink-soft">
                +
              </div>
            );
          })}
          <p className="ml-1 hidden min-w-0 text-xs text-ink-soft sm:block">
            {ready ? 'Sẵn sàng so sánh, AI sẽ gợi ý nên chọn cái nào' : 'Chọn thêm ít nhất 1 sản phẩm'}
          </p>
        </div>
        <button type="button" onClick={() => compareStore.clear()} className="cursor-pointer px-2 text-xs font-medium text-ink-soft hover:text-accent">
          Xóa
        </button>
        <Link
          to={`/compare?ids=${list.map((c) => c.id).join(',')}`}
          aria-disabled={!ready}
          onClick={(e) => !ready && e.preventDefault()}
          className={clsx('btn btn--sm', ready ? 'btn--primary' : 'btn--ghost pointer-events-none opacity-60')}
        >
          <span className="btn-label">So sánh ({list.length})</span>
        </Link>
      </div>
    </div>
  );
}
