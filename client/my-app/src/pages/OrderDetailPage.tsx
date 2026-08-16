import { useState, type CSSProperties } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, X } from 'lucide-react';
import clsx from 'clsx';
import { errorMessage } from '../auth/AuthContext';
import {
  orderControllerCancel,
  useOrderControllerFindOne,
} from '../api/hooks';
import { Button } from '../components/ui/Button';
import { Dialog } from '../components/ui/Dialog';
import {
  formatDateTime,
  formatVND,
  firstImage,
  orderStatusClass,
  orderStatusLabel,
} from '../lib/format';

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const orderId = Number(id);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const orderQuery = useOrderControllerFindOne(orderId, {
    query: { select: (res) => res.data },
  });
  const [confirming, setConfirming] = useState(false);

  const cancelMutation = useMutation({
    mutationFn: () => orderControllerCancel(orderId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/orders'] });
      setConfirming(false);
      toast.success('đã hủy đơn hàng');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const order = orderQuery.data;
  const total = order?.snapshots.reduce((sum, item) => sum + item.price, 0);

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-16">
      <Link
        to="/orders"
        className="reveal inline-flex items-center gap-2 text-sm text-ink-soft transition-colors hover:text-accent"
        style={{ '--reveal-delay': '0ms' } as CSSProperties}
      >
        <ArrowLeft size={14} aria-hidden />
        quay lại đơn hàng
      </Link>

      {orderQuery.isPending ? (
        <p className="mt-12 text-sm text-ink-soft">đang tải đơn hàng…</p>
      ) : orderQuery.isError ? (
        <p className="mt-12 text-sm text-ink-soft">
          không tìm thấy đơn hàng này.
        </p>
      ) : order ? (
        <>
          <div className="mt-8 flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="eyebrow">chi tiết đơn</p>
              <h1 className="display mt-6">
                đơn hàng <em>#{order.id}</em>
              </h1>
            </div>
            <span
              className={clsx('badge', orderStatusClass(order.status))}
            >
              {orderStatusLabel(order.status)}
            </span>
          </div>

          <dl className="apparatus mt-10">
            <div className="apparatus-item">
              <dt className="apparatus-key">tạo lúc</dt>
              <span className="apparatus-line" aria-hidden />
              <dd className="apparatus-val">
                {formatDateTime(order.createdAt)}
              </dd>
            </div>
            <div className="apparatus-item">
              <dt className="apparatus-key">cập nhật</dt>
              <span className="apparatus-line" aria-hidden />
              <dd className="apparatus-val">
                {formatDateTime(order.updatedAt)}
              </dd>
            </div>
          </dl>

          <div className="card-hairline mt-12 overflow-hidden">
            {order.snapshots.map((item, idx) => {
              const image = firstImage(item.images);
              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-6 px-6 py-5 ${
                    idx > 0 ? 'hairline-t' : ''
                  }`}
                >
                  {image ? (
                    <img
                      src={image}
                      alt={item.productName}
                      className="h-20 w-20 flex-shrink-0 rounded-md border border-line object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-20 flex-shrink-0 items-center justify-center rounded-md border border-line bg-paper-emit text-xs text-ink-soft">
                      chưa có ảnh
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg leading-snug">
                      {item.productName}
                    </p>
                    <p className="mt-1 font-mono text-xs text-ink-soft">
                      {item.skuValue}
                    </p>
                  </div>
                  <p className="font-mono text-sm">{formatVND(item.price)}</p>
                </div>
              );
            })}
            <div className="flex items-baseline justify-between gap-4 hairline-t bg-paper-emit px-6 py-5">
              <span className="text-sm text-ink-soft">tổng tiền</span>
              <span className="font-mono text-lg font-semibold">
                {formatVND(total ?? 0)}
              </span>
            </div>
          </div>

          {order.status === 'PENDING_CONFIRMATION' && (
            <div className="mt-8 flex justify-end">
              <Button variant="ghost" onClick={() => setConfirming(true)}>
                <X size={16} aria-hidden />
                hủy đơn hàng
              </Button>
            </div>
          )}

          {confirming && (
            <Dialog
              open
              title="hủy đơn hàng"
              onClose={() => setConfirming(false)}
            >
              <p className="mt-4 text-sm leading-relaxed text-ink-soft">
                bạn chắc chắn muốn hủy đơn{' '}
                <span className="font-mono text-ink">#{order.id}</span>?
                số lượng tồn kho sẽ được hoàn lại.
              </p>
              <div className="mt-8 flex gap-3">
                <Button
                  variant="ghost"
                  wide
                  onClick={() => setConfirming(false)}
                >
                  không, giữ đơn
                </Button>
                <Button
                  wide
                  loading={cancelMutation.isPending}
                  onClick={() => cancelMutation.mutate()}
                >
                  xác nhận hủy
                </Button>
              </div>
            </Dialog>
          )}
        </>
      ) : null}

      {orderQuery.isError && (
        <div className="mt-6 flex justify-end">
          <Button variant="ghost" onClick={() => navigate('/orders')}>
            xem danh sách đơn
          </Button>
        </div>
      )}
    </div>
  );
}
