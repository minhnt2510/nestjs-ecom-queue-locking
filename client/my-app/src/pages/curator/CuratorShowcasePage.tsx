import { Link, useParams } from 'react-router-dom';
import { Award, ExternalLink, Quote } from 'lucide-react';
import { curatorInitial, curatorProductHref, trackCuratorClick, usePublicCurator } from '../../api/curator';
import { formatVND } from '../../lib/format';

/** Tủ hàng công khai của một curator; link sản phẩm mang ref=curator:<id> để quy kết đơn. */
export function CuratorShowcasePage() {
  const id = Number(useParams<{ id: string }>().id);
  const { data, isLoading, isError, refetch } = usePublicCurator(id);

  if (isLoading) return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-ink-soft">Đang tải tủ hàng…</div>;
  if (isError || !data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-base font-bold text-ink">Không tìm thấy tủ hàng</p>
        <p className="mt-1 text-sm text-ink-soft">Curator không tồn tại hoặc chưa được duyệt trên sàn.</p>
        <div className="mt-5 flex justify-center gap-3">
          <button type="button" onClick={() => refetch()} className="btn btn--primary inline-flex text-xs">
            Thử tải lại
          </button>
          <Link to="/curators" className="btn btn--soft inline-flex text-xs">Xem các curator khác</Link>
        </div>
      </div>
    );
  }
  const items = data.items ?? [];
  const social = data.socialChannel && /^https?:\/\//.test(data.socialChannel) ? data.socialChannel : null;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <header className="flex flex-col items-center gap-3 rounded-lg bg-white p-6 text-center shadow-[var(--shadow-card)] md:flex-row md:text-left">
        {data.avatar ? (
          <img src={data.avatar} alt="" className="h-20 w-20 rounded-full border border-line object-cover" />
        ) : (
          <span className="grid h-20 w-20 place-items-center rounded-full bg-accent text-2xl font-bold text-white">{curatorInitial(data.displayName)}</span>
        )}
        <div className="min-w-0 flex-1">
          <p className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-accent"><Award size={13} />Curator · Bậc {data.tier}</p>
          <h1 className="page-title mt-0.5">{data.displayName}</h1>
          {data.niche && <p className="text-sm font-medium text-ink">{data.niche}</p>}
          {data.bio && <p className="mt-1 max-w-2xl text-sm text-ink-soft">{data.bio}</p>}
          {social && (
            <a href={social} target="_blank" rel="noreferrer noopener" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
              <ExternalLink size={12} />Kênh của curator
            </a>
          )}
        </div>
        <div className="text-center">
          <p className="tnum text-2xl font-bold text-ink">{items.length}</p>
          <p className="text-xs text-ink-soft">sản phẩm tuyển chọn</p>
        </div>
      </header>

      {items.length === 0 ? (
        <p className="mt-10 text-center text-sm text-ink-soft">Curator chưa thêm sản phẩm nào.</p>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {items.map((it) => (
            <li key={it.id} className="flex flex-col overflow-hidden rounded-lg bg-white shadow-[var(--shadow-card)]">
              <Link to={curatorProductHref(data.id, it.productId)} onClick={() => trackCuratorClick(data.id)} className="group flex flex-1 flex-col">
                <div className="aspect-square overflow-hidden bg-paper-emit">
                  {it.product.image && <img src={it.product.image} alt={it.product.name} className="h-full w-full object-cover transition-transform group-hover:scale-105" />}
                </div>
                <div className="flex flex-1 flex-col p-3">
                  <p className="line-clamp-2 text-sm font-semibold text-ink group-hover:text-accent">{it.product.name}</p>
                  <p className="mt-0.5 text-[11px] text-ink-soft">{it.product.shopName ?? 'Gian hàng'}</p>
                  <p className="tnum mt-1 text-sm font-bold text-accent">{formatVND(it.product.price)}</p>
                  {!it.product.inStock && <p className="text-[11px] font-semibold text-ink-soft">Tạm hết hàng</p>}
                  {it.curatorNote && (
                    <p className="mt-2 flex gap-1 rounded-md bg-paper-emit p-2 text-xs italic text-ink-soft">
                      <Quote size={12} className="mt-0.5 shrink-0 text-accent" />{it.curatorNote}
                    </p>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
