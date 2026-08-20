import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { errorMessage } from '../../auth/AuthContext';
import {
  orderControllerUpdateStatus,
  useOrderControllerFindAllManage,
} from '../../api/hooks';
import type { OrderControllerUpdateStatusBody } from '../../api/hooks';
import {
  formatDateTime,
  formatVND,
  orderStatusClass,
  orderStatusLabel,
} from '../../lib/format';

type OrderStatusValue = OrderControllerUpdateStatusBody['status'];

/** Các trạng thái có thể chuyển tiếp từ trạng thái hiện tại. */
const NEXT_ACTIONS: Record<string, { status: OrderStatusValue; label: string; danger?: boolean }[]> = {
  PENDING_CONFIRMATION: [
    { status: 'PENDING_PICKUP', label: 'Xác nhận đơn' },
    { status: 'CANCELLED', label: 'Hủy đơn', danger: true },
  ],
  PENDING_PICKUP: [
    { status: 'PENDING_DELIVERY', label: 'Giao vận chuyển' },
    { status: 'CANCELLED', label: 'Hủy đơn', danger: true },
  ],
  PENDING_DELIVERY: [
    { status: 'DELIVERED', label: 'Đã giao' },
    { status: 'RETURNED', label: 'Trả hàng', danger: true },
  ],
  DELIVERED: [{ status: 'RETURNED', label: 'Nhận trả hàng', danger: true }],
  RETURNED: [],
  CANCELLED: [],
};

export function SellerOrdersPage() {
  const queryClient = useQueryClient();
  const ordersQuery = useOrderControllerFindAllManage({
    query: { select: (res) => res.data },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: OrderStatusValue }) =>
      orderControllerUpdateStatus(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/orders/manage'] });
      toast.success('Đã cập nhật trạng thái đơn hàng');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const orders = ordersQuery.data ?? [];

  return (
    <div>
      <h1 className="page-title">Đơn hàng của shop</h1>
      <p className="mt-1 text-sm text-ink-soft">
        Xác nhận, giao hàng và theo dõi đơn chứa sản phẩm của bạn
      </p>

      <div className="mt-4 overflow-x-auto rounded-lg bg-white shadow-[var(--shadow-card)]">
        {ordersQuery.isPending ? (
          <p className="p-10 text-sm text-ink-soft">Đang tải đơn hàng…</p>
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center gap-4 px-6 py-20 text-center">
            <span className="period" aria-hidden />
            <p className="text-base font-bold text-ink">
              Chưa có đơn hàng nào
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
              Khi khách đặt sản phẩm của bạn, đơn hàng sẽ xuất hiện tại đây.
            </p>
          </div>
        ) : (
          <table className="tbl min-w-[56rem]">
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Khách hàng</th>
                <th>Trạng thái</th>
                <th>Sản phẩm</th>
                <th>Tổng tiền</th>
                <th>Đặt lúc</th>
                <th aria-label="Thao tác" />
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const total = order.snapshots.reduce(
                  (sum, snap) => sum + snap.price * snap.quantity,
                  0,
                );
                const itemCount = order.snapshots.reduce(
                  (sum, snap) => sum + snap.quantity,
                  0,
                );
                const actions = NEXT_ACTIONS[order.status] ?? [];
                const pending = updateMutation.isPending &&
                  updateMutation.variables?.id === order.id;
                return (
                  <tr key={order.id}>
                    <td className="tnum text-sm font-semibold text-ink">
                      #{order.id}
                    </td>
                    <td className="text-sm text-ink">
                      {order.user?.name ?? '—'}
                      <p className="text-xs text-ink-soft">
                        {order.user?.email ?? ''}
                      </p>
                    </td>
                    <td>
                      <span
                        className={clsx('badge', orderStatusClass(order.status))}
                      >
                        {orderStatusLabel(order.status)}
                      </span>
                    </td>
                    <td className="tnum text-sm text-ink-soft">
                      {itemCount} món
                    </td>
                    <td className="tnum text-sm font-bold text-accent">
                      {formatVND(total)}
                    </td>
                    <td className="text-sm text-ink-soft">
                      {formatDateTime(order.createdAt)}
                    </td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        {actions.map((action) => (
                          <button
                            key={action.status}
                            className={clsx(
                              'btn btn--sm',
                              action.danger ? 'btn--ghost text-error' : 'btn--primary',
                            )}
                            disabled={pending}
                            onClick={() =>
                              updateMutation.mutate({
                                id: order.id,
                                status: action.status,
                              })
                            }
                          >
                            {action.label}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
