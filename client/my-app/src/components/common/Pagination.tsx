import clsx from 'clsx';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { tr } from '@/lib/i18n';

export function Pagination({
  page,
  totalPages,
  onPage,
}: {
  page: number;
  totalPages: number;
  onPage: (page: number) => void;
}) {
  const from = Math.max(1, page - 2);
  const to = Math.min(totalPages, page + 2);
  const pages: number[] = [];
  for (let i = from; i <= to; i++) pages.push(i);

  return (
    <nav
      className="mt-10 flex items-center justify-center gap-2"
      aria-label={tr('common.phan_trang')}
    >
      <button
        className="btn btn--ghost btn--sm"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
        aria-label={tr('common.trang_truoc')}
      >
        <ChevronLeft size={14} aria-hidden />
      </button>
      {from > 1 && (
        <>
          <PageButton page={1} active={false} onClick={() => onPage(1)} />
          {from > 2 && <span className="px-1 text-ink-soft">…</span>}
        </>
      )}
      {pages.map((p) => (
        <PageButton
          key={p}
          page={p}
          active={p === page}
          onClick={() => onPage(p)}
        />
      ))}
      {to < totalPages && (
        <>
          {to < totalPages - 1 && <span className="px-1 text-ink-soft">…</span>}
          <PageButton
            page={totalPages}
            active={false}
            onClick={() => onPage(totalPages)}
          />
        </>
      )}
      <button
        className="btn btn--ghost btn--sm"
        disabled={page >= totalPages}
        onClick={() => onPage(page + 1)}
        aria-label={tr('common.trang_sau')}
      >
        <ChevronRight size={14} aria-hidden />
      </button>
    </nav>
  );
}

function PageButton({
  page,
  active,
  onClick,
}: {
  page: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={clsx('btn btn--sm', active ? 'btn--primary' : 'btn--ghost')}
      aria-current={active ? 'page' : undefined}
      aria-label={`Trang ${page}`}
      onClick={onClick}
    >
      {page}
    </button>
  );
}
