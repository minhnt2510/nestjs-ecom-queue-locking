import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { MessageCircle, Store, X } from 'lucide-react';
import clsx from 'clsx';
import { errorMessage } from '../../auth/AuthContext';
import {
  buyerOrderControllerCancel,
  useBuyerOrderControllerFindAll,
} from '../../api/hooks';
import type { BuyerOrderControllerFindAll200Item } from '../../api/hooks';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import {
  formatDateTime,
  formatVND,
  orderStatusClass,
  orderStatusLabel,
} from '../../lib/format';

type Order = BuyerOrderControllerFindAll200Item;

export function OrdersPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const ordersQuery = useBuyerOrderControllerFindAll(
    { status: '' },
    {
      query: { select: (res) => res.data },
    },
  );
  const [statusFilter, setStatusFilter] = useState('');
  const [cancelling, setCancelling] = useState<Order | null>(null);

  const cancelMutation = useMutation({
    mutationFn: (id: number) => buyerOrderControllerCancel(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/buyer/orders'] });
      setCancelling(null);
      toast.success('Đã hủy đơn hàng');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const raw = ordersQuery.data;
  const orders: Order[] = Array.isArray(raw)
    ? raw
    : Array.isArray((raw as any)?.data)
      ? (raw as any).data
      : [];
  const filtered = statusFilter
    ? orders.filter((o) => o.status === statusFilter)
    : orders;

  const FILTERS = [
    { key: '', label: 'Tất cả' },
    { key: 'PENDING_CONFIRMATION', label: 'Chờ xác nhận' },
    { key: 'PENDING_PICKUP', label: 'Chờ lấy hàng' },
    { key: 'PENDING_DELIVERY', label: 'Đang giao' },
    { key: 'DELIVERED', label: 'Đã giao' },
    { key: 'CANCELLED', label: 'Đã hủy' },
    { key: 'RETURNED', label: 'Đã trả' },
  ] as const;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h1 className="page-title">Đơn mua</h1>
        <span className="text-sm text-ink-soft">
          Theo dõi trạng thái và hủy đơn khi cần thiết
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Lọc trạng thái đơn">
        {FILTERS.map((f) => {
          const count =
            f.key === ''
              ? orders?.length ?? 0
              : orders?.filter((o) => o.status === f.key).length ?? 0;
          return (
            <button
              key={f.key}
              role="tab"
              aria-selected={statusFilter === f.key}
              className={clsx(
                'rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                statusFilter === f.key
                  ? 'bg-accent text-white'
                  : 'bg-white text-ink-soft shadow-[var(--shadow-card)] hover:text-accent',
              )}
              onClick={() => setStatusFilter(f.key)}
            >
              {f.label}
              <span className="tnum ml-1 opacity-70">({count})</span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 space-y-4">
        {ordersQuery.isPending ? (
          <div className="rounded-xl bg-white p-12 text-center text-sm text-ink-soft shadow-[var(--shadow-card)]">
            Đang tải đơn hàng…
          </div>
        ) : !filtered?.length ? (
          <div className="flex flex-col items-center gap-4 rounded-xl bg-white px-6 py-20 text-center shadow-[var(--shadow-card)]">
            <span className="period" aria-hidden />
            <p className="text-base font-bold text-ink">Chưa có đơn hàng nào</p>
            <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
              {statusFilter
                ? 'Không có đơn hàng nào ở trạng thái này.'
                : 'Đơn hàng sau khi đặt sẽ xuất hiện tại đây.'}
            </p>
          </div>
        ) : (
          filtered.map((order) => {
            const total = order.snapshots.reduce((sum, item) => sum + item.price * item.quantity, 0);
            const shopName = (order as any).createdBy?.shopName;
            const shopId = (order as any).createdById || (order as any).createdBy?.id;

            return (
              <div
                key={order.id}
                className="overflow-hidden rounded-xl bg-white border border-line shadow-[var(--shadow-card)] transition-all hover:border-accent/30 hover:shadow-md"
              >
                {/* Order Shop Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-paper-emit/40 px-4 py-3 sm:px-6">
                  <div className="flex items-center gap-2">
                    <Store size={16} className="text-accent shrink-0" />
                    {shopId ? (
                      <Link
                        to={`/shop/${shopId}`}
                        className="text-sm font-bold text-ink hover:text-accent hover:underline transition-colors"
                      >
                        {shopName || 'Gian Hàng'}
                      </Link>
                    ) : (
                      <span className="text-sm font-bold text-ink">{shopName || 'Gian Hàng'}</span>
                    )}
                    <span className="rounded bg-accent/10 px-1.5 py-0.2 text-[10px] font-bold text-accent">
                      Shop
                    </span>
                    {shopId && (
                      <Link
                        to={`/chat?sellerId=${shopId}`}
                        className="ml-2 inline-flex items-center gap-1 rounded border border-line bg-white px-2 py-0.5 text-xs font-semibold text-ink-soft hover:border-accent hover:text-accent transition-colors"
                      >
                        <MessageCircle size={12} />
                        <span>Chat</span>
                      </Link>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="tnum text-xs font-semibold text-ink-soft">#{order.id}</span>
                    <span className="text-line-strong">|</span>
                    <span className={clsx('badge', orderStatusClass(order.status))}>
                      {orderStatusLabel(order.status)}
                    </span>
                  </div>
                </div>

                {/* Items List */}
                <div
                  className="divide-y divide-line/60 cursor-pointer"
                  onClick={() => navigate(`/orders/${order.id}`)}
                >
                  {order.snapshots.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4 p-4 sm:px-6 hover:bg-paper-emit/20 transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-md border border-line bg-paper-emit">
                          {Array.isArray(item.images) && item.images[0] ? (
                            <img
                              src={item.images[0]}
                              alt={item.productName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="grid h-full w-full place-items-center text-xs text-ink-soft">
                              SP
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="line-clamp-1 text-sm font-semibold text-ink">
                            {item.productName}
                          </p>
                          <p className="text-xs text-ink-soft">Phân loại: {item.skuValue}</p>
                          <p className="text-xs text-ink-soft">x{item.quantity}</p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="tnum text-sm font-bold text-accent">
                          {formatVND(item.price * item.quantity)}
                        </p>
                        {item.discountAmount > 0 && (
                          <p className="tnum text-xs text-ink-soft line-through">
                            {formatVND((item.price + item.discountAmount / item.quantity) * item.quantity)}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Order Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-paper-emit/20 px-4 py-3.5 sm:px-6">
                  <div className="text-xs text-ink-soft">
                    Ngày đặt: {formatDateTime(order.createdAt)}
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-right">
                      <span className="text-xs text-ink-soft mr-2">
                        Tổng số tiền ({order.snapshots.length} sản phẩm):
                      </span>
                      <span className="tnum text-base font-bold text-accent">
                        {formatVND(total)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {order.status === 'PENDING_CONFIRMATION' && (
                        <button
                          type="button"
                          className="rounded-lg border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-ink-soft hover:border-error hover:text-error transition-colors"
                          onClick={() => setCancelling(order)}
                        >
                          Hủy đơn
                        </button>
                      )}
                      <button
                        type="button"
                        className="rounded-lg bg-accent px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-accent-strong transition-colors"
                        onClick={() => navigate(`/orders/${order.id}`)}
                      >
                        Xem chi tiết
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {cancelling && (
        <Dialog open title="Hủy đơn hàng" onClose={() => setCancelling(null)}>
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            Bạn chắc chắn muốn hủy đơn{' '}
            <span className="tnum font-semibold text-ink">#{cancelling.id}</span>?
            Số lượng tồn kho sẽ được hoàn lại.
          </p>
          <div className="mt-8 flex gap-3">
            <Button
              variant="ghost"
              wide
              onClick={() => setCancelling(null)}
            >
              Không, giữ đơn
            </Button>
            <Button
              wide
              loading={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate(cancelling.id)}
            >
              Xác nhận hủy
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
