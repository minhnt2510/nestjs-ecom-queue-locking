import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { ArrowLeft, Crown, Sparkles, X } from 'lucide-react';
import { ProductImage } from '@/components/common/ProductImage';
import { formatVND } from '@/utils/format';
import { compareProducts } from '../api';
import { compareStore } from '../store';
import { AiBadge, Stars } from '../components/AiBadge';

/** So sánh 2–3 sản phẩm: bảng thông số, ô tốt nhất được tô, AI khuyên nên chọn cái nào. */
export function ComparePage() {
  const [params, setParams] = useSearchParams();
  const ids = useMemo(
    () =>
      [...new Set((params.get('ids') ?? '').split(',').map(Number))].filter((n) => Number.isInteger(n) && n > 0).slice(0, 3),
    [params],
  );
  const query = useQuery({
    queryKey: ['ai', 'compare', ids],
    queryFn: () => compareProducts(ids),
    enabled: ids.length >= 2,
    staleTime: 5 * 60_000,
  });
  const removeId = (id: number) => {
    compareStore.remove(id);
    setParams({ ids: ids.filter((x) => x !== id).join(',') });
  };

  const data = query.data;
  const cols = data?.products.length ?? ids.length;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6">
      <Link to="/store" className="inline-flex items-center gap-2 text-sm font-medium text-ink-soft hover:text-accent">
        <ArrowLeft size={15} aria-hidden /> Tiếp tục mua sắm
      </Link>
      <h1 className="page-title mt-3">So sánh sản phẩm</h1>

      {ids.length < 2 ? (
        <div className="mt-6 rounded-lg bg-white p-8 text-center shadow-[var(--shadow-card)]">
          <p className="text-sm text-ink-soft">Chọn từ 2 đến 3 sản phẩm bằng nút “So sánh” trên thẻ sản phẩm hoặc trang chi tiết.</p>
          <Link to="/store" className="btn btn--primary mt-4">
            <span className="btn-label">Khám phá sản phẩm</span>
          </Link>
        </div>
      ) : query.isPending ? (
        <div className="mt-6 grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {ids.map((id) => (
            <div key={id} className="h-72 animate-pulse rounded-lg bg-white shadow-[var(--shadow-card)]" />
          ))}
        </div>
      ) : query.isError || !data ? (
        <p className="mt-6 text-sm text-error">Không tải được dữ liệu so sánh. Sản phẩm có thể đã ngừng bán.</p>
      ) : (
        <>
          {/* Lời khuyên của AI */}
          <section className="mt-5 rounded-lg border border-gold/40 bg-gradient-to-br from-gold-soft to-white p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center gap-2">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-gold">
                <Sparkles size={14} aria-hidden />
              </span>
              <h2 className="text-base font-bold text-ink">Nên chọn cái nào?</h2>
              <AiBadge rule={!data.usedAi} />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink">{data.verdict}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {data.picks.map((p) => {
                const prod = data.products.find((x) => x.id === p.productId);
                return prod ? (
                  <span key={p.label} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs shadow-sm">
                    <Crown size={12} className="text-gold" aria-hidden />
                    <span className="font-semibold text-ink">{p.label}:</span>
                    <span className="max-w-[180px] truncate text-ink-soft">{prod.name}</span>
                  </span>
                ) : null;
              })}
            </div>
          </section>

          {/* Bảng so sánh */}
          <div className="mt-5 overflow-x-auto rounded-lg bg-white shadow-[var(--shadow-card)]">
            <table className="w-full min-w-[640px] table-fixed border-collapse text-sm">
              <colgroup>
                <col className="w-36 sm:w-44" />
                {data.products.map((p) => (
                  <col key={p.id} />
                ))}
              </colgroup>
              <thead>
                <tr className="align-top">
                  <th className="sticky left-0 bg-white p-4 text-left text-xs font-semibold uppercase tracking-wider text-ink-soft">Sản phẩm</th>
                  {data.products.map((p) => (
                    <th key={p.id} className="border-l border-line p-4 text-left font-normal">
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => removeId(p.id)}
                          className="absolute -right-1 -top-1 z-10 grid h-6 w-6 cursor-pointer place-items-center rounded-full bg-white text-ink-soft shadow hover:text-accent"
                          aria-label={`Bỏ ${p.name} khỏi so sánh`}
                        >
                          <X size={13} />
                        </button>
                        <Link to={`/products/${p.id}`} className="block aspect-square overflow-hidden rounded-md bg-paper-emit">
                          <ProductImage src={p.image ?? undefined} alt={p.name} className="h-full w-full object-cover transition-transform hover:scale-105" />
                        </Link>
                        <Link to={`/products/${p.id}`} className="mt-2.5 line-clamp-2 block font-semibold text-ink hover:text-accent">
                          {p.name}
                        </Link>
                        <p className="mt-1 tnum text-base font-bold text-accent">{formatVND(p.minPrice)}</p>
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-ink-soft">
                          <Stars value={p.rating} size={11} /> {p.reviewCount ? `${p.rating} (${p.reviewCount})` : 'Chưa có đánh giá'}
                        </div>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.table.map((row, r) => (
                  <tr key={row.label} className={clsx(r % 2 === 0 && 'bg-paper-emit/50')}>
                    <th scope="row" className="sticky left-0 bg-inherit p-3.5 text-left text-xs font-semibold text-ink-soft">
                      {row.label}
                    </th>
                    {row.values.map((v, i) => {
                      const isBest = row.best != null && data.products[i]?.id === row.best;
                      return (
                        <td key={i} className={clsx('border-l border-line p-3.5 align-top text-ink', isBest && 'font-semibold')}>
                          <span className={clsx(isBest && 'rounded bg-success/10 px-1.5 py-0.5 text-success')}>{v}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
