import { useState, type CSSProperties } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { PackageOpen, X } from 'lucide-react';
import clsx from 'clsx';
import { errorMessage } from '../auth/AuthContext';
import {
  orderControllerCancel,
  useOrderControllerFindAll,
} from '../api/hooks';
import type { OrderControllerFindAll200Item } from '../api/hooks';
import { Button } from '../components/ui/Button';
import { Dialog } from '../components/ui/Dialog';
import {
  formatDateTime,
  formatVND,
  orderStatusClass,
  orderStatusLabel,
} from '../lib/format';

type Order = OrderControllerFindAll200Item;

export function OrdersPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const ordersQuery = useOrderControllerFindAll({
    query: { select: (res) => res.data },
  });
  const [cancelling, setCancelling] = useState<Order | null>(null);

  const cancelMutation = useMutation({
    mutationFn: (id: number) => orderControllerCancel(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/orders'] });
      setCancelling(null);
      toast.success('Đã hủy đơn hàng');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const orders = ordersQuery.data;

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-16">
      <div
        className="reveal"
        style={{ '--reveal-delay': '0ms' } as CSSProperties}
      >
        <p className="eyebrow">Đơn hàng</p>
        <h1 className="display mt-6">
          Lịch sử <em>mua hàng</em>
        </h1>
        <p className="lede mt-6">
          Theo dõi trạng thái và hủy đơn khi cần thiết.
        </p>
      </div>

      <div className="card-hairline mt-12 overflow-x-auto">
        {ordersQuery.isPending ? (
          <p className="p-10 text-sm text-ink-soft">Đang tải đơn hàng…</p>
        ) : !orders?.length ? (
          <div className="flex flex-col items-center gap-6 px-6 py-20 text-center">
            <PackageOpen size={40} className="text-ink-soft" aria-hidden />
            <p className="text-lg font-medium">Chưa có đơn hàng nào</p>
            <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
              Đơn hàng sau khi đặt sẽ xuất hiện tại đây.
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
              {orders.map((order) => (
                <tr
                  key={order.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/orders/${order.id}`)}
                >
                  <td className="font-mono text-sm">#{order.id}</td>
                  <td>
                    <span
                      className={clsx('badge', orderStatusClass(order.status))}
                    >
                      {orderStatusLabel(order.status)}
                    </span>
                  </td>
                  <td className="text-sm">
                    {order.snapshots.length} sản phẩm
                  </td>
                  <td className="font-mono text-sm">
                    {formatVND(
                      order.snapshots.reduce(
                        (sum, item) => sum + item.price,
                        0,
                      ),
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
            <span className="font-mono text-ink">#{cancelling.id}</span>?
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
