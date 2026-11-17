import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { MessageSquare, Pencil, Star } from 'lucide-react';
import {
  manageReviewControllerReply,
  useManageReviewControllerFindAll,
  type ManageReviewControllerFindAll200DataItem,
} from '../../../api/hooks';
import { errorMessage } from '../../auth/lib/AuthContext';
import { Button } from '../../../shared/ui/Button';
import { Pagination } from '../../../shared/components/Pagination';
import { ReviewImageStrip } from '../../reviews/components/ReviewImages';
import { formatDateTime } from '../../../shared/lib/format';

const PAGE_SIZE = 10;

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating}/5 sao`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={14}
          aria-hidden
          className={n <= rating ? 'fill-gold text-gold' : 'text-line-strong'}
        />
      ))}
    </span>
  );
}

function ReplyBlock({ review }: { review: ManageReviewControllerFindAll200DataItem }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(review.replyContent ?? '');

  const replyMutation = useMutation({
    mutationFn: (content: string) => manageReviewControllerReply(review.id, { content }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/manage/reviews'] });
      setEditing(false);
      toast.success('Đã lưu trả lời');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const save = (e: FormEvent) => {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;
    replyMutation.mutate(content);
  };

  if (!editing) {
    return (
      <div className="mt-3 rounded-md bg-paper-emit p-3">
        {review.replyContent ? (
          <>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
              <MessageSquare size={13} aria-hidden />
              Phản hồi của shop
              {review.repliedAt && (
                <span className="font-normal text-ink-soft">
                  · {formatDateTime(review.repliedAt)}
                </span>
              )}
            </p>
            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
              {review.replyContent}
            </p>
            <button
              type="button"
              className="btn btn--ghost btn--sm mt-2"
              onClick={() => setEditing(true)}
            >
              <Pencil size={13} aria-hidden />
              Sửa trả lời
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn btn--soft btn--sm"
            onClick={() => setEditing(true)}
          >
            <MessageSquare size={13} aria-hidden />
            Trả lời đánh giá
          </button>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={save} className="mt-3 rounded-md bg-paper-emit p-3">
      <textarea
        className="input min-h-20 resize-y"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Viết phản hồi cho khách hàng…"
        maxLength={1000}
        autoFocus
      />
      <div className="mt-2 flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          className="btn--sm"
          onClick={() => {
            setEditing(false);
            setText(review.replyContent ?? '');
          }}
        >
          Hủy
        </Button>
        <Button type="submit" className="btn--sm" loading={replyMutation.isPending} disabled={!text.trim()}>
          Lưu trả lời
        </Button>
      </div>
    </form>
  );
}

export function SellerReviewsPage() {
  const [page, setPage] = useState(1);
  const reviewsQuery = useManageReviewControllerFindAll(
    { page: String(page), limit: String(PAGE_SIZE) },
    { query: { select: (res) => res.data } },
  );
  const reviews = reviewsQuery.data?.data ?? [];
  const totalPages = Math.max(1, Math.ceil((reviewsQuery.data?.total ?? 0) / PAGE_SIZE));

  return (
    <div>
      <div>
        <h1 className="page-title">Đánh giá</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Xem đánh giá của khách về sản phẩm và trả lời công khai.
        </p>
      </div>

      <div className="mt-4">
        {reviewsQuery.isPending ? (
          <p className="rounded-lg bg-white p-10 text-sm text-ink-soft shadow-[var(--shadow-card)]">
            Đang tải đánh giá…
          </p>
        ) : reviews.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-lg bg-white px-6 py-20 text-center shadow-[var(--shadow-card)]">
            <Star size={28} className="text-ink-soft/30" aria-hidden />
            <p className="text-base font-bold text-ink">Chưa có đánh giá nào</p>
            <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
              Khi khách hàng đánh giá sản phẩm của shop, bạn sẽ thấy chúng ở đây.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {reviews.map((r) => (
              <li key={r.id} className="rounded-lg bg-white p-4 shadow-[var(--shadow-card)]">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {r.user.avatar ? (
                      <img
                        src={r.user.avatar}
                        alt={r.user.name}
                        className="h-9 w-9 rounded-full object-cover"
                      />
                    ) : (
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent">
                        {r.user.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div>
                      <p className="text-sm font-semibold text-ink">{r.user.name}</p>
                      <div className="mt-0.5 flex items-center gap-2">
                        <Stars rating={r.rating} />
                        <span className="text-xs text-ink-soft">
                          {formatDateTime(r.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <Link
                    to={`/products/${r.product.id}`}
                    className="shrink-0 text-xs font-semibold text-accent hover:underline"
                  >
                    {r.product.name}
                  </Link>
                </div>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink">
                  {r.content}
                </p>
                <ReviewImageStrip images={r.images} size={60} />
                <ReplyBlock review={r} />
              </li>
            ))}
          </ul>
        )}
      </div>

      {totalPages > 1 && <Pagination page={page} totalPages={totalPages} onPage={setPage} />}
    </div>
  );
}
