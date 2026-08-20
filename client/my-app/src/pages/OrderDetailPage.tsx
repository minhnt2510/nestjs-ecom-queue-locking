import { useState } from 'react';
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
import { ProductImage } from '../components/ProductImage';
import { OrderStatusTimeline } from '../components/OrderStatusTimeline';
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
      toast.success('Đã hủy đơn hàng');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const order = orderQuery.data;
  const total = order?.snapshots.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6">
      <Link
        to="/orders"
        className="inline-flex items-center gap-2 text-sm font-medium text-ink-soft transition-colors hover:text-accent"
      >
        <ArrowLeft size={15} aria-hidden />
        Quay lại đơn hàng
      </Link>

      {orderQuery.isPending ? (
        <p className="mt-6 text-sm text-ink-soft">Đang tải đơn hàng…</p>
      ) : orderQuery.isError ? (
        <p className="mt-6 text-sm text-ink-soft">
          Không tìm thấy đơn hàng này.
        </p>
      ) : order ? (
        <>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="page-title">
                Đơn hàng <span className="text-accent">#{order.id}</span>
              </h1>
              <p className="mt-1 text-xs text-ink-soft">
                Tạo lúc {formatDateTime(order.createdAt)} · Cập nhật{' '}
                {formatDateTime(order.updatedAt)}
              </p>
            </div>
            <span className={clsx('badge', orderStatusClass(order.status))}>
              {orderStatusLabel(order.status)}
            </span>
          </div>

          {/* timeline trạng thái */}
          <div className="mt-4 rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
            <OrderStatusTimeline status={order.status} />
          </div>

          {/* ledger */}
          <div className="mt-4 overflow-hidden rounded-lg bg-white shadow-[var(--shadow-card)]">
            {order.snapshots.map((item, idx) => {
              const image = firstImage(item.images);
              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-5 px-5 py-4 ${
                    idx > 0 ? 'border-t border-line' : ''
                  }`}
                >
                  <ProductImage
                    src={image}
                    alt={item.productName}
                    className="h-16 w-16 flex-shrink-0 rounded-md border border-line object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold leading-snug text-ink">
                      {item.productName}
                    </p>
                    <p className="mt-1 text-xs text-ink-soft">
                      <span className="tnum">{item.skuValue}</span>
                      {item.quantity > 1 && (
                        <span className="tnum ml-2 font-semibold text-ink">
                          × {item.quantity}
                        </span>
                      )}
                    </p>
                  </div>
                  <p className="tnum text-sm font-bold text-ink">
                    {formatVND(item.price * item.quantity)}
                  </p>
                </div>
              );
            })}
            <div className="flex items-baseline justify-between gap-4 border-t border-line bg-paper-emit px-5 py-4">
              <span className="text-sm font-semibold text-ink-soft">Tổng tiền</span>
              <span className="tnum text-xl font-extrabold text-accent">
                {formatVND(total ?? 0)}
              </span>
            </div>
          </div>

          {/* thông tin giao hàng */}
          {order.shippingAddress && (
            <div className="mt-4 rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
              <h2 className="border-b border-line pb-2 text-sm font-bold text-ink">
                Thông tin giao hàng
              </h2>
              <dl className="mt-3 flex flex-col gap-2 text-sm">
                <div className="flex gap-3">
                  <dt className="w-24 shrink-0 text-ink-soft">Người nhận</dt>
                  <dd className="font-semibold text-ink">
                    {order.shippingName || '—'}
                  </dd>
                </div>
                <div className="flex gap-3">
                  <dt className="w-24 shrink-0 text-ink-soft">Điện thoại</dt>
                  <dd className="tnum text-ink">
                    {order.shippingPhone || '—'}
                  </dd>
                </div>
                <div className="flex gap-3">
                  <dt className="w-24 shrink-0 text-ink-soft">Địa chỉ</dt>
                  <dd className="leading-relaxed text-ink">
                    {order.shippingAddress}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          {order.status === 'PENDING_CONFIRMATION' && (
            <div className="mt-6 flex justify-end">
              <Button variant="ghost" onClick={() => setConfirming(true)}>
                <X size={16} aria-hidden />
                Hủy đơn hàng
              </Button>
            </div>
          )}

          {confirming && (
            <Dialog
              open
              title="Hủy đơn hàng"
              onClose={() => setConfirming(false)}
            >
              <p className="mt-4 text-sm leading-relaxed text-ink-soft">
                Bạn chắc chắn muốn hủy đơn{' '}
                <span className="tnum font-semibold text-ink">#{order.id}</span>?
                Số lượng tồn kho sẽ được hoàn lại.
              </p>
              <div className="mt-8 flex gap-3">
                <Button
                  variant="ghost"
                  wide
                  onClick={() => setConfirming(false)}
                >
                  Không, giữ đơn
                </Button>
                <Button
                  wide
                  loading={cancelMutation.isPending}
                  onClick={() => cancelMutation.mutate()}
                >
                  Xác nhận hủy
                </Button>
              </div>
            </Dialog>
          )}
        </>
      ) : null}

      {orderQuery.isError && (
        <div className="mt-6 flex justify-end">
          <Button variant="ghost" onClick={() => navigate('/orders')}>
            Xem danh sách đơn
          </Button>
        </div>
      )}
    </div>
  );
}
