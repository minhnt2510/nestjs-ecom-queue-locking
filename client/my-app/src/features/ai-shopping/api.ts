import axios from 'axios';
import { useQuery } from '@tanstack/react-query';
import type { ProductControllerFindAll200, ProductControllerFindAll200DataItem } from '@/api/hooks';

// ─── Kiểu dữ liệu (khớp server/src/modules/ai/insights) ─────────────

export interface ReviewQuote {
  reviewId: number;
  rating: number;
  author: string;
  text: string;
}

export interface ReviewTopic {
  key: string;
  label: string;
  positive: number;
  negative: number;
  mentions: number;
  quotes: ReviewQuote[];
}

export interface ReviewInsights {
  count: number;
  average: number;
  distribution: Record<'1' | '2' | '3' | '4' | '5', number>;
  satisfied: number;
  topics: ReviewTopic[];
  pros: string[];
  cons: string[];
  summary: string;
  usedAi: boolean;
  suggestedQuestions: string[];
}

export interface AskResult {
  answer: string;
  citations: ReviewQuote[];
  usedAi: boolean;
}

export interface CompareProduct {
  id: number;
  name: string;
  image: string | null;
  minPrice: number;
  maxPrice: number;
  inStock: boolean;
  rating: number;
  reviewCount: number;
  sold: number;
  shop: string;
  shopId: number;
  brand: string | null;
  categories: string[];
  variants: string[];
  pros: string[];
  cons: string[];
  satisfied: number;
}

export interface CompareResult {
  products: CompareProduct[];
  table: Array<{ label: string; values: string[]; best?: number }>;
  verdict: string;
  picks: Array<{ productId: number; label: string }>;
  usedAi: boolean;
}

export type Fit = 'om' | 'vua' | 'rong';

export type SizeAdviceResult =
  | { supported: false }
  | {
      supported: true;
      variantId: number;
      optionId: number | null;
      kind: 'letter' | 'waist' | 'shoe';
      size: string;
      alternative: string | null;
      confidence: 'cao' | 'vừa' | 'thấp';
      reason: string;
      evidence: ReviewQuote[];
    };

export interface Recommendation {
  id: number;
  reason: string;
}

// ─── Gọi API ────────────────────────────────────────────────────────

export const getReviewInsights = (productId: number) =>
  axios.get<ReviewInsights>(`/ai/products/${productId}/review-insights`).then((r) => r.data);

export const askProduct = (productId: number, question: string) =>
  axios.post<AskResult>(`/ai/products/${productId}/ask`, { question }).then((r) => r.data);

export const compareProducts = (ids: number[]) =>
  axios.post<CompareResult>('/ai/products/compare', { ids }).then((r) => r.data);

export const getSizeAdvice = (
  productId: number,
  body: { heightCm: number; weightKg: number; footLengthCm?: number; fit?: Fit; variantId?: number },
) => axios.post<SizeAdviceResult>(`/ai/products/${productId}/size-advice`, body).then((r) => r.data);

export const getRecommendations = (authenticated: boolean, recentIds: number[], limit = 12) =>
  axios
    .post<{ items: Recommendation[]; personalized: boolean }>(
      authenticated ? '/buyer/ai/recommendations' : '/ai/recommendations',
      { recentIds, limit },
    )
    .then((r) => r.data);

export const semanticSearch = (q: string, limit = 12) =>
  axios
    .get<{ items: Array<{ id: number; score: number }> }>('/ai/semantic-search', { params: { q, limit } })
    .then((r) => r.data);

export const visualSearch = (imageBase64: string, hint?: string) =>
  axios
    .post<{ items: Array<{ id: number; score: number }>; detected: string | null; category?: string | null; usedAi: boolean }>(
      '/ai/visual-search',
      { imageBase64, hint: hint || undefined },
    )
    .then((r) => r.data);

/** Lấy dữ liệu thẻ sản phẩm theo danh sách id (giữ đúng thứ tự xếp hạng của AI). */
export async function fetchProductsByIds(ids: number[]): Promise<ProductControllerFindAll200DataItem[]> {
  if (!ids.length) return [];
  const res = await axios.get<ProductControllerFindAll200>('/products', {
    params: { ids: ids.slice(0, 48).join(','), limit: Math.min(48, ids.length), page: 1 },
  });
  const byId = new Map(res.data.data.map((p) => [p.id, p]));
  return ids.map((id) => byId.get(id)).filter((p): p is ProductControllerFindAll200DataItem => !!p);
}

export function useProductsByIds(ids: number[], enabled = true) {
  return useQuery({
    queryKey: ['ai', 'products-by-ids', ids],
    queryFn: () => fetchProductsByIds(ids),
    enabled: enabled && ids.length > 0,
    staleTime: 60_000,
  });
}

export function useReviewInsights(productId: number) {
  return useQuery({
    queryKey: ['ai', 'review-insights', productId],
    queryFn: () => getReviewInsights(productId),
    enabled: productId > 0,
    staleTime: 5 * 60_000,
    retry: 1,
  });
}
