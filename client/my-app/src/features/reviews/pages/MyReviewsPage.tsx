import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Star, Trash2 } from 'lucide-react';
import { errorMessage } from '@/features/auth/context/AuthContext';
import {
  reviewControllerRemove,
  useReviewControllerFindMine,
} from '@/api/hooks';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { ProductImage } from '@/components/common/ProductImage';
import { ReviewImageStrip } from '@/features/reviews/components/ReviewImages';
import { formatDate } from '@/utils/format';
import { tr } from '@/lib/i18n';

export function MyReviewsPage() {
  const queryClient = useQueryClient();
  const reviewsQuery = useReviewControllerFindMine({
    query: { select: (res) => res.data },
  });
  const [deleting, setDeleting] = useState<number | null>(null);

  const deleteMutation = useMutation({
    mutationFn: (id: number) => reviewControllerRemove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/reviews/mine'] });
      setDeleting(null);
      toast.success(tr('reviews.da_xoa_danh_gia'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const reviews = reviewsQuery.data ?? [];

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h1 className="page-title">{tr('reviews.danh_gia_cua_toi')}</h1>
        <span className="text-sm text-ink-soft">
          {reviews.length > 0 ? tr('reviews.danh_gia_2', { length: reviews.length }) : ''}
        </span>
      </div>

      {reviewsQuery.isPending ? (
        <p className="mt-6 text-sm text-ink-soft">{tr('reviews.dang_tai')}</p>
      ) : reviews.length === 0 ? (
        <div className="mt-4 flex flex-col items-center gap-4 rounded-lg bg-white px-6 py-24 text-center shadow-[var(--shadow-card)]">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-accent-soft text-accent">
            <Star size={28} aria-hidden />
          </span>
          <p className="text-base font-bold text-ink">
            {tr('reviews.ban_chua_co_danh_gia_nao')}
          </p>
          <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
            {tr('reviews.sau_khi_nhan_hang_hay_danh')}
          </p>
          <Link
            to="/orders"
            className="mt-1 rounded-md bg-accent px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-strong"
          >
            {tr('reviews.xem_don_hang_da_giao')}
          </Link>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {reviews.map((review) => {
            return (
              <li
                key={review.id}
                className="rounded-lg bg-white p-4 shadow-[var(--shadow-card)]"
              >
                <div className="flex items-start gap-4">
                  <Link
                    to={`/products/${review.product.id}`}
                    className="flex-shrink-0"
                  >
                    <ProductImage
                      alt=""
                      className="h-16 w-16 rounded-md border border-line"
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        to={`/products/${review.product.id}`}
                        className="text-sm font-semibold text-ink transition-colors hover:text-accent"
                      >
                        {review.product.name}
                      </Link>
                      <span className="text-xs text-ink-soft">
                        {formatDate(review.createdAt)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <span
                        className="flex items-center gap-0.5"
                        aria-label={`${review.rating} sao`}
                      >
                        {Array.from({ length: 5 }, (_, i) => (
                          <Star
                            key={i}
                            size={13}
                            className={
                              i < review.rating
                                ? 'fill-gold text-gold'
                                : 'text-line-strong'
                            }
                          />
                        ))}
                      </span>
                      <span className="text-xs text-ink-soft">
                        {review.rating} {tr('reviews.sao')}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink">
                      {review.content}
                    </p>
                    <ReviewImageStrip images={review.images} size={60} />
                  </div>
                  <button
                    className="btn btn--ghost btn--sm flex-shrink-0 text-error"
                    onClick={() => setDeleting(review.id)}
                    aria-label={tr('reviews.xoa_danh_gia')}
                  >
                    <Trash2 size={14} aria-hidden />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {deleting !== null && (
        <Dialog
          open
          title={tr('reviews.xoa_danh_gia')}
          onClose={() => setDeleting(null)}
        >
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            {tr('reviews.ban_chac_chan_muon_xoa_danh')}
          </p>
          <div className="mt-8 flex gap-3">
            <Button variant="ghost" wide onClick={() => setDeleting(null)}>
              {tr('reviews.huy')}
            </Button>
            <Button
              wide
              loading={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate(deleting)}
            >
              {tr('reviews.xoa')}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
