import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { ProductCard } from '@/features/catalog/components/product/ProductCard';
import { getRecommendations, useProductsByIds } from '../api';
import { recentViews } from '../store';
import { AiBadge } from './AiBadge';

/**
 * "Gợi ý cho bạn": dựa trên sản phẩm vừa xem, yêu thích và đã mua (đăng nhập).
 * `excludeId` để ẩn sản phẩm đang xem khi đặt ở trang chi tiết.
 */
export function RecommendedForYou({
  title = 'Gợi ý cho bạn',
  excludeId,
  limit = 10,
  className = 'mt-4',
}: {
  title?: string;
  excludeId?: number;
  limit?: number;
  className?: string;
}) {
  const { status } = useAuth();
  const authed = status === 'authenticated';
  const recent = useMemo(() => recentViews().filter((id) => id !== excludeId), [excludeId]);
  const recQuery = useQuery({
    queryKey: ['ai', 'recommendations', authed, recent.slice(0, 10), excludeId],
    queryFn: () => getRecommendations(authed, excludeId ? [excludeId, ...recent] : recent, limit + 2),
    enabled: status !== 'loading',
    staleTime: 2 * 60_000,
  });
  const items = (recQuery.data?.items ?? []).filter((i) => i.id !== excludeId).slice(0, limit);
  const products = useProductsByIds(items.map((i) => i.id));
  const reasons = new Map(items.map((i) => [i.id, i.reason]));

  if (recQuery.isError || (recQuery.isSuccess && items.length === 0)) return null;
  const loading = recQuery.isPending || products.isPending;

  return (
    <section className={`${className} rounded-lg bg-white p-4 shadow-[var(--shadow-card)] sm:p-6`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-gold">
          <Sparkles size={14} aria-hidden />
        </span>
        <h2 className="text-base font-bold text-ink">{title}</h2>
        <AiBadge rule />
        {recQuery.data && (
          <span className="text-xs text-ink-soft">
            {recQuery.data.personalized ? '· Theo sản phẩm bạn đã xem, yêu thích và đã mua' : '· Được nhiều người mua quan tâm'}
          </span>
        )}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {loading
          ? Array.from({ length: 5 }).map((_, i) => <div key={i} className="aspect-[3/5] animate-pulse rounded-md bg-paper-emit" />)
          : (products.data ?? []).map((p) => (
              <div key={p.id} className="flex flex-col">
                <ProductCard product={p} />
                <p className="mt-1.5 line-clamp-1 px-1 text-[11px] text-gold-strong" title={reasons.get(p.id)}>
                  {reasons.get(p.id)}
                </p>
              </div>
            ))}
      </div>
    </section>
  );
}
