import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { X } from 'lucide-react';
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

      <div className="mt-3 overflow-x-auto rounded-lg bg-white shadow-[var(--shadow-card)]">
        {ordersQuery.isPending ? (
          <p className="p-10 text-sm text-ink-soft">Đang tải đơn hàng…</p>
        ) : !filtered?.length ? (
          <div className="flex flex-col items-center gap-4 px-6 py-20 text-center">
            <span className="period" aria-hidden />
            <p className="text-base font-bold text-ink">
              Chưa có đơn hàng nào
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
              {statusFilter
                ? 'Không có đơn hàng nào ở trạng thái này.'
                : 'Đơn hàng sau khi đặt sẽ xuất hiện tại đây.'}
            </p>
          </div>
        ) : (
          <table className="tbl min-w-[46rem]">
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Trạng thái</th>
                <th>Sản phẩm</th>
                <th>Tổng tiền</th>
                <th>Tạo lúc</th>
                <th aria-label="Thao tác" />
              </tr>
            </thead>
            <tbody>
              {filtered?.map((order) => (
                <tr
                  key={order.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/orders/${order.id}`)}
                >
                  <td className="tnum text-sm font-semibold text-ink">
                    #{order.id}
                  </td>
                  <td>
                    <span
                      className={clsx('badge', orderStatusClass(order.status))}
                    >
                      {orderStatusLabel(order.status)}
                    </span>
                  </td>
                  <td className="tnum text-sm text-ink-soft">
                    {order.snapshots.length} mục
                  </td>
                  <td>
                    <p className="tnum text-sm font-bold text-ink">
                      {formatVND(
                        order.snapshots.reduce(
                          (sum, item) => sum + item.price * item.quantity,
                          0,
                        ),
                      )}
                    </p>
                    {order.snapshots.some((s) => s.discountAmount > 0) && (
                      <p className="tnum text-xs text-error">
                        Giảm -{formatVND(order.snapshots.reduce((sum, s) => sum + s.discountAmount, 0))}
                      </p>
                    )}
                  </td>
                  <td className="text-sm text-ink-soft">
                    {formatDateTime(order.createdAt)}
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-end gap-2">
                      {order.status === 'PENDING_CONFIRMATION' && (
                        <button
                          className="btn btn--ghost btn--sm"
                          onClick={() => setCancelling(order)}
                        >
                          <X size={14} aria-hidden />
                          Hủy đơn
                        </button>
                      )}
                      <button
                        className="btn btn--ghost btn--sm"
                        onClick={() => navigate(`/orders/${order.id}`)}
                      >
                        Xem
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
