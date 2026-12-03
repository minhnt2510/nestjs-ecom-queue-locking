import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ChevronDown, Star } from 'lucide-react';
import clsx from 'clsx';
import {
  getReviewControllerFindByProductQueryKey,
  reviewControllerCreate,
  useBuyerOrderControllerFindAll,
  useReviewControllerFindByProduct,
} from '@/api/hooks';
import type {
  BuyerOrderControllerFindAll200Item,
  ReviewControllerFindByProduct200DataItem,
} from '@/api/hooks';
import { errorMessage, useAuth } from '@/features/auth/context/AuthContext';
import { imageUrl } from "@/utils/format";
import { formatDate } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { ReviewImagePicker, ReviewImageStrip } from './ReviewImages';
import { tr } from '@/lib/i18n';

const PAGE_SIZE = 5;

export function ReviewSection({
  productId,
  productSkuIds,
  productName,
}: {
  productId: number;
  productSkuIds?: number[];
  productName?: string;
}) {
  const { user, status } = useAuth();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<ReviewControllerFindByProduct200DataItem[]>(
    [],
  );
  const [showForm, setShowForm] = useState(false);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [content, setContent] = useState('');
  const [images, setImages] = useState<string[]>([]);

  const authenticated = status === 'authenticated';

  const ordersQuery = useBuyerOrderControllerFindAll(
    { status: '' },
    {
      query: { select: (res) => res.data, enabled: authenticated },
    },
  );

  const ordersList = Array.isArray(ordersQuery.data)
    ? ordersQuery.data
    : Array.isArray((ordersQuery.data as any)?.data)
      ? ((ordersQuery.data as any).data as BuyerOrderControllerFindAll200Item[])
      : [];

  const hasPurchasedAndDelivered = Boolean(
    ordersList.some((order) => {
      if (order.status !== 'DELIVERED') return false;
      return order.items?.some((snap) =>
        (productSkuIds?.length ? productSkuIds.includes(snap.skuId) : false) ||
        (productName ? snap.productName?.toLowerCase().includes(productName.toLowerCase()) : false),
      );
    }),
  );

  const reviewsQuery = useReviewControllerFindByProduct(
    productId,
    { page: String(page), limit: String(PAGE_SIZE) },
    { query: { select: (res) => res.data } },
  );
  const result = reviewsQuery.data;

  useEffect(() => {
    if (!result) return;
    setItems((prev) =>
      page === 1 ? result.data : [...prev, ...result.data],
    );
  }, [result, page]);

  const myReview = items.find((item) => item.user.id === user?.id);
  const canReview = authenticated && hasPurchasedAndDelivered && !myReview && !showForm;

  // Từ nút "Đánh giá" ở chi tiết đơn (/products/:id#danh-gia): cuộn tới đây và mở sẵn form một lần.
  const location = useLocation();
  const autoOpened = useRef(false);
  useEffect(() => {
    if (location.hash !== '#danh-gia') return;
    document.getElementById('danh-gia')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (canReview && !autoOpened.current) {
      autoOpened.current = true;
      setShowForm(true);
    }
  }, [location.hash, canReview]);

  const invalidate = () => {
    queryClient.invalidateQueries({
      queryKey: getReviewControllerFindByProductQueryKey(productId),
    });
  };

  const createMutation = useMutation({
    mutationFn: () => reviewControllerCreate(productId, { rating, content, images }),
    onSuccess: () => {
      toast.success(tr('reviews.cam_on_ban_da_danh_gia'));
      setShowForm(false);
      setContent('');
      setImages([]);
      setRating(5);
      setPage(1);
      invalidate();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const summary = result?.summary;
  const distribution = summary?.distribution;
  const loadedAll = result ? items.length >= result.total : true;

  return (
    <section
      id="danh-gia"
      className="mt-4 scroll-mt-24 rounded-lg bg-white p-4 shadow-[var(--shadow-card)] sm:p-6"
      aria-label={tr('reviews.danh_gia_san_pham')}
    >
      <h2 className="border-b border-line pb-2 text-base font-bold text-ink">
        {tr('reviews.danh_gia_san_pham')}
        {summary && summary.count > 0 && (
          <span className="ml-2 text-sm font-medium text-ink-soft">
            ({summary.count} {tr('reviews.luot')}
          </span>
        )}
      </h2>


      <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-[240px_1fr]">
        {/* summary */}
        <div className="flex flex-col items-center rounded-lg bg-paper-emit px-4 py-6 md:self-start">
          {summary && summary.count > 0 ? (
            <>
              <p className="tnum text-5xl font-extrabold text-accent">
                {summary.average.toFixed(1)}
              </p>
              <div className="mt-2 flex items-center gap-0.5" aria-hidden>
                {Array.from({ length: 5 }, (_, i) => (
                  <Star
                    key={i}
                    size={16}
                    className={
                      i < Math.round(summary.average)
                        ? 'fill-gold text-gold'
                        : 'text-line-strong'
                    }
                  />
                ))}
              </div>
              <p className="mt-2 text-xs text-ink-soft">
                {summary.count} {tr('reviews.danh_gia')}
              </p>
              <div className="mt-4 w-full space-y-1.5">
                {([5, 4, 3, 2, 1] as const).map((star) => {
                  const count = distribution?.[star] ?? 0;
                  const pct = summary.count ? (count / summary.count) * 100 : 0;
                  return (
                    <div
                      key={star}
                      className="flex items-center gap-2 text-xs text-ink-soft"
                    >
                      <span className="w-6 text-right tabular-nums">{star}</span>
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                        <span
                          className="block h-full rounded-full bg-gold"
                          style={{ width: `${pct}%` }}
                        />
                      </span>
                      <span className="w-6 tabular-nums">{count}</span>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="py-6 text-center">
              <Star
                size={32}
                className="mx-auto text-line-strong"
                aria-hidden
              />
              <p className="mt-2 text-sm font-semibold text-ink">
                {tr('reviews.chua_co_danh_gia')}
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                {tr('reviews.hay_la_nguoi_dau_tien_nhan')}
              </p>
            </div>
          )}

          {canReview && (
            <button
              className="mt-4 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-strong"
              onClick={() => setShowForm(true)}
            >
              {tr('reviews.viet_danh_gia')}
            </button>
          )}
          {authenticated && !hasPurchasedAndDelivered && !myReview && (
            <div className="mt-4 rounded-md border border-line bg-white/70 p-2.5 text-center text-xs text-ink-soft">
              {tr('reviews.chi_khach_hang_da_mua_va')}
            </div>
          )}
          {!authenticated && (
            <Link
              to="/login"
              className="mt-4 text-xs font-semibold text-accent transition-opacity hover:opacity-80"
            >
              {tr('reviews.dang_nhap_de_danh_gia')}
            </Link>
          )}
        </div>

        {/* list + form */}
        <div className="min-w-0">
          {showForm && (
            <form
              className="mb-5 rounded-lg border border-line bg-paper-emit p-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!content.trim()) {
                  toast.error('Vui lòng nhập nội dung đánh giá');
                  return;
                }
                createMutation.mutate();
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-bold text-ink">{tr('reviews.danh_gia_cua_ban')}</p>
                <div
                  className="flex items-center gap-0.5"
                  role="radiogroup"
                  aria-label={tr('reviews.so_sao')}
                >
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active =
                      (hoverRating || rating) >= star;
                    return (
                      <button
                        key={star}
                        type="button"
                        role="radio"
                        aria-checked={rating === star}
                        aria-label={`${star} sao`}
                        className="p-0.5"
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => setRating(star)}
                      >
                        <Star
                          size={20}
                          className={clsx(
                            'transition-colors',
                            active
                              ? 'fill-gold text-gold'
                              : 'text-line-strong hover:text-gold',
                          )}
                        />
                      </button>
                    );
                  })}
                  <span className="ml-2 text-xs font-semibold text-ink">
                    {rating} {tr('reviews.sao')}
                  </span>
                </div>
              </div>
              <textarea
                className="input mt-3 min-h-24 w-full resize-y"
                placeholder={tr('reviews.chia_se_trai_nghiem_cua_ban')}
                value={content}
                maxLength={1000}
                onChange={(e) => setContent(e.target.value)}
              />
              <ReviewImagePicker value={images} onChange={setImages} />
              <div className="mt-3 flex items-center justify-end gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setShowForm(false);
                    setContent('');
                    setImages([]);
                  }}
                >
                  {tr('reviews.huy')}
                </Button>
                <Button
                  type="submit"
                  loading={createMutation.isPending}
                  disabled={!content.trim()}
                >
                  {tr('reviews.gui_danh_gia')}
                </Button>
              </div>
            </form>
          )}

          {myReview && (
            <p className="mb-4 rounded-md bg-accent-soft px-3 py-2 text-xs font-medium text-accent">
              {tr('reviews.ban_da_danh_gia_san_pham')}
            </p>
          )}

          {reviewsQuery.isPending && items.length === 0 ? (
            <div className="space-y-4" aria-hidden>
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-full bg-paper-emit" />
                    <div className="h-3 w-32 rounded bg-paper-emit" />
                  </div>
                  <div className="mt-2 h-3 w-full rounded bg-paper-emit" />
                  <div className="mt-1.5 h-3 w-2/3 rounded bg-paper-emit" />
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-soft">
              {tr('reviews.chua_co_danh_gia_nao_cho')}
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {items.map((review) => (
                <li key={review.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    {review.user.avatar ? (
                      <img
                        src={imageUrl(review.user.avatar)}
                        alt={review.user.name}
                        className="h-9 w-9 rounded-full object-cover"
                      />
                    ) : (
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent">
                        {(review.user.name || 'U').charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {review.user.name}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span
                          className="flex items-center gap-0.5"
                          aria-label={`${review.rating} sao`}
                        >
                          {Array.from({ length: 5 }, (_, i) => (
                            <Star
                              key={i}
                              size={12}
                              className={
                                i < review.rating
                                  ? 'fill-gold text-gold'
                                  : 'text-line-strong'
                              }
                            />
                          ))}
                        </span>
                        <span className="text-xs text-ink-soft">
                          {formatDate(review.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-ink">
                    {review.content}
                  </p>
                  <ReviewImageStrip images={review.images} />
                  {review.replyContent && (
                    <div className="mt-2.5 rounded-md bg-paper-emit px-3 py-2 text-sm">
                      <p className="text-xs font-semibold text-ink">{tr('reviews.phan_hoi_cua_shop')}</p>
                      <p className="mt-0.5 whitespace-pre-line text-ink-soft">{review.replyContent}</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          {!loadedAll && !reviewsQuery.isPending && (
            <button
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-line-strong px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronDown size={15} aria-hidden />
              {tr('reviews.xem_them_danh_gia')}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
