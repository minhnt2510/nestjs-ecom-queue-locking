import { useQuery } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { ProductCard } from '@/features/catalog/components/product/ProductCard';
import { fetchProductsByIds, semanticSearch } from '../api';

/**
 * "Có thể bạn đang tìm": kết quả gần nghĩa (vector) khi tìm từ khóa ra ít hoặc không ra kết quả.
 * `excludeIds` = sản phẩm đã có trong kết quả chính để không lặp.
 */
export function SemanticSuggestions({ query, excludeIds = [] }: { query: string; excludeIds?: number[] }) {
  const q = query.trim();
  const result = useQuery({
    queryKey: ['ai', 'semantic', q],
    queryFn: async () => {
      const res = await semanticSearch(q, 16);
      return fetchProductsByIds(res.items.map((i) => i.id));
    },
    enabled: q.length >= 2,
    staleTime: 60_000,
  });
  const products = (result.data ?? []).filter((p) => !excludeIds.includes(p.id)).slice(0, 10);
  if (q.length < 2 || (!result.isPending && products.length === 0)) return null;

  return (
    <section className="mt-6 rounded-lg border border-gold/30 bg-gradient-to-b from-gold-soft/50 to-white p-4 sm:p-5">
      <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
        <Sparkles size={15} className="text-gold" aria-hidden />
        Có thể bạn đang tìm
        <span className="font-normal text-ink-soft">· sản phẩm gần nghĩa với “{q}”</span>
      </h3>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {result.isPending
          ? Array.from({ length: 5 }).map((_, i) => <div key={i} className="aspect-[3/5] animate-pulse rounded-md bg-paper-emit" />)
          : products.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
    </section>
  );
}
