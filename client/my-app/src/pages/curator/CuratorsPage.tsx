import { Link } from 'react-router-dom';
import { Award, Sparkles } from 'lucide-react';
import { curatorInitial, usePublicCurators } from '../../api/curator';

/** Danh sách curator đã được sàn duyệt */
export function CuratorsPage() {
  const { data = [], isLoading } = usePublicCurators();
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-accent"><Sparkles size={13} />Tủ hàng tuyển chọn</p>
          <h1 className="page-title mt-1">Curator của sàn</h1>
          <p className="mt-1 text-sm text-ink-soft">Những người có gu chọn sẵn sản phẩm đáng mua từ nhiều gian hàng.</p>
        </div>
        <Link to="/curator" className="btn btn--primary btn--sm inline-flex items-center gap-1"><Award size={14} />Trở thành curator</Link>
      </div>
      {isLoading ? (
        <p className="mt-10 text-center text-sm text-ink-soft">Đang tải…</p>
      ) : data.length === 0 ? (
        <p className="mt-10 text-center text-sm text-ink-soft">Chưa có curator nào được duyệt.</p>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((c) => (
            <li key={c.id}>
              <Link to={`/curators/${c.id}`} className="flex h-full gap-3 rounded-lg bg-white p-4 shadow-[var(--shadow-card)] transition-colors hover:ring-1 hover:ring-accent">
                {c.avatar ? (
                  <img src={c.avatar} alt="" className="h-14 w-14 shrink-0 rounded-full border border-line object-cover" />
                ) : (
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-accent text-lg font-bold text-white">{curatorInitial(c.displayName)}</span>
                )}
                <div className="min-w-0">
                  <p className="font-bold text-ink">{c.displayName}</p>
                  <p className="text-xs text-ink-soft">{c.niche ?? 'Curator'} · {c.itemCount ?? 0} sản phẩm</p>
                  {c.bio && <p className="mt-1 line-clamp-2 text-xs text-ink-soft">{c.bio}</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
