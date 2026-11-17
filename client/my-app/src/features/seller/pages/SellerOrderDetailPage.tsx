import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQueryClient, useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { errorMessage } from '../../auth/lib/AuthContext';
import {
  useSellerOrderControllerFindOneManage,
  sellerOrderControllerUpdateStatus,
  sellerOrderControllerUpdateOrder,
  fulfillmentControllerPrint,
  areaControllerList,
} from '../../../api/hooks';
import { printLabels } from '../components/printOrders';
import type { SellerOrderControllerUpdateStatusBody } from '../../../api/hooks';
import { Button } from '../../../shared/ui/Button';
import { ProductImage } from '../../../shared/components/ProductImage';
import { Dialog } from '../../../shared/ui/Dialog';
import {
  formatDateTime,
  formatVND,
  orderStatusClass,
  orderStatusLabel,
} from '../../../shared/lib/format';
import { OrderStatusTimeline } from '../../orders/components/OrderStatusTimeline';
import { ShipmentPanel, type ShipmentPanelOrder } from '../components/ShipmentPanel';
import { OrderTotals } from '../../orders/components/OrderTotals';
import { ArrowLeft, Printer, Box, XCircle, FileText } from 'lucide-react';

type OrderStatusValue = SellerOrderControllerUpdateStatusBody['status'];

const NEXT_ACTIONS: Record<
  string,
  { status: OrderStatusValue; label: string; type: 'primary' | 'secondary' | 'danger'; icon?: React.ReactNode }[]
> = {
  PENDING_CONFIRMATION: [
    { status: 'PENDING_PICKUP', label: 'Chuẩn bị hàng', type: 'primary', icon: <Box className="w-4 h-4" /> },
    { status: 'CANCELLED', label: 'Hủy đơn hàng', type: 'danger', icon: <XCircle className="w-4 h-4" /> },
  ],
  PENDING_PICKUP: [
    // Không tạo vận đơn qua hãng → shop tự giao; muốn giao qua hãng thì dùng "Tạo vận đơn" ở khung Vận chuyển.
    { status: 'PENDING_DELIVERY', label: 'Shop tự giao (không qua hãng)', type: 'primary' },
    { status: 'CANCELLED', label: 'Hủy đơn hàng', type: 'danger' },
  ],
  // GĐ3: shop tự giao (không có vận đơn qua hãng) tự báo giao thất bại / giao lại / hoàn hàng.
  PENDING_DELIVERY: [{ status: 'DELIVERY_FAILED', label: 'Báo giao thất bại', type: 'danger' }],
  DELIVERY_FAILED: [
    { status: 'PENDING_DELIVERY', label: 'Giao lại', type: 'primary' },
    { status: 'CANCELLED', label: 'Hàng đã hoàn về — hủy đơn', type: 'danger' },
  ],
  DELIVERED: [],
  RETURNED: [],
  CANCELLED: [],
};

export function SellerOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading } = useSellerOrderControllerFindOneManage(Number(id));
  const order = data?.data;

  // In vận đơn: chỉ in nhãn của đơn này (dùng chung mẫu nhãn với "In nhãn" hàng loạt), không in cả trang.
  const { data: areas = [] } = useQuery({
    queryKey: ['/areas'],
    queryFn: () => areaControllerList().then((r) => r.data),
    staleTime: 600_000,
  });
  const printMutation = useMutation({
    mutationFn: () => fulfillmentControllerPrint({ orderIds: [Number(id)] }).then((r) => r.data),
    onSuccess: (d) => printLabels(d, areas),
    onError: (err) => toast.error(errorMessage(err)),
  });

  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const mutation = useMutation({
    mutationFn: (body: SellerOrderControllerUpdateStatusBody) =>
      sellerOrderControllerUpdateStatus(Number(id), body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/seller/orders'] });
      queryClient.invalidateQueries({ queryKey: ['/seller/orders/search'] });
      toast.success('Cập nhật trạng thái thành công');
      setIsCancelModalOpen(false);
    },
    onError: (err) => {
      // 409 = đơn vừa bị thao tác khác đổi trạng thái; tải lại để thấy trạng thái mới.
      queryClient.invalidateQueries({ queryKey: ['/seller/orders'] });
      toast.error(errorMessage(err));
    },
  });

  const [note, setNote] = useState('');
  const [isEditingNote, setIsEditingNote] = useState(false);

  const updateNoteMutation = useMutation({
    mutationFn: (sellerNote: string) => sellerOrderControllerUpdateOrder(Number(id), { sellerNote }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/seller/orders'] });
      toast.success('Đã lưu ghi chú');
      setIsEditingNote(false);
    },
    onError: () => toast.error('Lỗi khi lưu ghi chú'),
  });

  if (isLoading) return <div className="p-8 text-center text-gray-500">Đang tải...</div>;
  if (!order) return <div className="p-8 text-center text-red-500">Không tìm thấy đơn hàng.</div>;

  // GĐ3: đơn có vận đơn qua hãng thì trạng thái giao hàng chạy theo hành trình — chỉ còn hủy khi hãng chưa lấy hàng.
  const shipment = (order as ShipmentPanelOrder).shipment;
  const carrierActive = !!shipment && shipment.provider === 'SIM' && shipment.status !== 'CANCELLED';
  const actions = (NEXT_ACTIONS[order.status] ?? []).filter(
    (a) => !carrierActive || (a.status === 'CANCELLED' && shipment?.status === 'CREATED'),
  );

  const handleAction = (status: OrderStatusValue) => {
    if (status === 'CANCELLED') {
      setIsCancelModalOpen(true);
      return;
    }
    mutation.mutate({ status, note: 'Seller đổi trạng thái' });
  };

  const confirmCancel = () => {
    if (!cancelReason.trim()) {
      toast.error('Vui lòng nhập lý do hủy');
      return;
    }
    mutation.mutate({ status: 'CANCELLED', reason: cancelReason.trim() });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button onClick={() => navigate('/seller/orders')} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </button>
          <h1 className="text-2xl font-bold">Chi tiết đơn hàng #{order.id}</h1>
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${orderStatusClass(order.status)}`}>
            {orderStatusLabel(order.status)}
          </span>
        </div>
        <div className="flex space-x-3">
          <Button variant="soft" className="flex items-center" disabled={printMutation.isPending} onClick={() => printMutation.mutate()}>
            <Printer className="w-4 h-4 mr-2" />
            In vận đơn
          </Button>
        </div>
      </div>

      <div className="bg-paper-emit p-6 rounded-xl border border-gray-100 shadow-sm">
        <h2 className="text-lg font-semibold mb-6">Tiến trình đơn hàng</h2>
        <OrderStatusTimeline status={order.status} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="col-span-1 md:col-span-2 space-y-6">
          <div className="bg-paper-emit p-6 rounded-xl border border-gray-100 shadow-sm">
            <h2 className="text-lg font-semibold mb-4">Danh sách sản phẩm</h2>
            <div className="space-y-4">
              {order.snapshots.map((snap: any) => (
                <div key={snap.id} className="flex space-x-4 border-b border-gray-100 pb-4 last:border-0 last:pb-0">
                  <ProductImage
                    src={(snap as any).images?.[0]}
                    alt={snap.productName}
                    className="w-20 h-20 object-cover rounded-lg border border-gray-200"
                  />
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{snap.productName}</p>
                    <p className="text-sm text-gray-500 mt-1">Phân loại: {snap.skuValue}</p>
                    <div className="mt-2 flex justify-between">
                      <span className="text-gray-900">{formatVND(snap.price)} x {snap.quantity}</span>
                      <span className="font-medium text-primary">{formatVND(snap.price * snap.quantity)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6 pt-4 border-t border-gray-100">
              <OrderTotals order={order} />
              <p className="mt-2 text-xs text-gray-500">
                Thanh toán: {order.paymentMethod === 'COD' ? 'Khi nhận hàng (COD)' : order.paymentMethod}
              </p>
            </div>
          </div>

          <div className="bg-paper-emit p-6 rounded-xl border border-gray-100 shadow-sm">
            <h2 className="text-lg font-semibold mb-4 flex items-center">
              <FileText className="w-5 h-5 mr-2 text-gray-500" />
              Lịch sử thao tác
            </h2>
            <div className="space-y-4 relative before:absolute before:inset-0 before:ml-2 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-gray-200 before:to-transparent">
               {(order as any).history?.map((hist: any) => (
                 <div key={hist.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                  <div className="flex items-center justify-center w-4 h-4 rounded-full border border-white bg-primary text-slate-500 shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow" />
                  <div className="w-[calc(100%-2rem)] md:w-[calc(50%-1.5rem)] p-4 rounded-xl border border-gray-100 bg-white shadow-sm">
                    <div className="flex items-center justify-between space-x-2 mb-1">
                      <div className="font-bold text-gray-900">{orderStatusLabel(hist.newStatus)}</div>
                      <time className="text-xs font-medium text-gray-500">{formatDateTime(hist.createdAt)}</time>
                    </div>
                    <div className="text-sm text-gray-600">
                      {hist.actorType === 'BUYER' && 'Người mua'}
                      {hist.actorType === 'SELLER' && 'Người bán'}
                      {hist.actorType === 'SYSTEM' && 'Hệ thống'}
                      {hist.actorType === 'ADMIN' && 'Quản trị sàn'}
                      {hist.actorType === 'COURIER' && 'Đơn vị vận chuyển'}
                      {hist.note && ` - Ghi chú: ${hist.note}`}
                      {hist.reason && ` - Lý do: ${hist.reason}`}
                    </div>
                  </div>
                </div>
               ))}
               {!(order as any).history?.length && (
                 <p className="text-sm text-gray-500 text-center relative z-10 bg-white inline-block px-2">Chưa có lịch sử</p>
               )}
            </div>
          </div>
        </div>

        <div className="col-span-1 space-y-6">
          <div className="bg-paper-emit p-6 rounded-xl border border-gray-100 shadow-sm">
            <h2 className="text-lg font-semibold mb-4">Vận chuyển</h2>
            <ShipmentPanel order={order as ShipmentPanelOrder} />
          </div>

          <div className="bg-paper-emit p-6 rounded-xl border border-gray-100 shadow-sm">
            <h2 className="text-lg font-semibold mb-4">Khách hàng</h2>
            <div className="space-y-2 text-sm">
              <p><span className="text-gray-500 block mb-1">Người nhận:</span> <span className="font-medium text-gray-900 text-base">{order.shippingName || order.user?.name}</span></p>
              <p><span className="text-gray-500 block mb-1">Số điện thoại:</span> <span className="font-medium text-gray-900">{order.shippingPhone}</span></p>
              <p><span className="text-gray-500 block mb-1">Địa chỉ giao hàng:</span> <span className="font-medium text-gray-900">{order.shippingAddress}</span></p>
            </div>
          </div>

          <div className="bg-paper-emit p-6 rounded-xl border border-gray-100 shadow-sm">
            <h2 className="text-lg font-semibold mb-4">Ghi chú nội bộ</h2>
            {isEditingNote ? (
              <div className="space-y-3">
                <textarea
                  className="w-full text-sm border-gray-300 rounded-md shadow-sm focus:border-primary focus:ring focus:ring-primary/50"
                  rows={4}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ghi chú về đơn hàng..."
                />
                <div className="flex space-x-2">
                  <Button 
                    className="flex-1" 
                    loading={updateNoteMutation.isPending}
                    onClick={() => updateNoteMutation.mutate(note)}
                  >
                    Lưu
                  </Button>
                  <Button variant="ghost" onClick={() => setIsEditingNote(false)}>Hủy</Button>
                </div>
              </div>
            ) : (
              <div>
                <p className="text-sm text-gray-700 whitespace-pre-wrap min-h-10">
                  {order.sellerNote || <span className="text-gray-400 italic">Chưa có ghi chú</span>}
                </p>
                <Button 
                  variant="soft" 
                  className="w-full mt-4 text-sm"
                  onClick={() => {
                    setNote(order.sellerNote || '');
                    setIsEditingNote(true);
                  }}
                >
                  {order.sellerNote ? 'Sửa ghi chú' : 'Thêm ghi chú'}
                </Button>
              </div>
            )}
          </div>

          <div className="bg-paper-emit p-6 rounded-xl border border-gray-100 shadow-sm">
            <h2 className="text-lg font-semibold mb-4">Thao tác xử lý</h2>
            {actions.length === 0 ? (
              <p className="text-gray-500 text-sm">Không có thao tác nào khả dụng ở trạng thái này.</p>
            ) : (
              <div className="space-y-3">
                {actions.map((act: any) => (
                  <Button
                    key={act.status}
                    className="w-full flex items-center justify-center py-6 text-base"
                    variant={act.type === 'primary' ? 'primary' : act.type === 'danger' ? 'ghost' : 'soft'}
                    onClick={() => handleAction(act.status)}
                    disabled={mutation.isPending}
                  >
                    {act.icon && <span className="mr-2">{act.icon}</span>}
                    {act.label}
                  </Button>
                ))}
              </div>
            )}
            {/* Giải thích ai chốt bước tiếp theo, để seller (và người xem demo) hiểu luồng giao hàng */}
            {order.status === 'PENDING_PICKUP' && !carrierActive && (
              <p className="mt-3 rounded-md bg-paper-emit p-3 text-xs text-ink-soft">
                Giao qua hãng: bấm <b>Tạo vận đơn</b> ở khung Vận chuyển — trạng thái sau đó chạy theo hãng (bản demo có nút mô phỏng hãng báo mốc).
              </p>
            )}
            {order.status === 'PENDING_DELIVERY' && !carrierActive && (
              <p className="mt-3 rounded-md bg-paper-emit p-3 text-xs text-ink-soft">
                Đơn shop tự giao: shop không tự xác nhận "Đã giao". Trạng thái <b>Đã giao</b> do <b>người mua</b> xác nhận bằng nút "Đã nhận hàng" trong đơn của họ.
              </p>
            )}
            {carrierActive && (
              <p className="mt-3 rounded-md bg-paper-emit p-3 text-xs text-ink-soft">
                Đơn giao qua hãng: trạng thái lấy hàng / đang giao / đã giao cập nhật theo hãng vận chuyển (webhook có chữ ký). Bản demo dùng các nút mô phỏng ở khung Vận chuyển.
              </p>
            )}
          </div>
        </div>
      </div>

      <Dialog open={isCancelModalOpen} onClose={() => setIsCancelModalOpen(false)} title="Xác nhận hủy đơn hàng">
        <div className="p-6 pt-0">
          <p className="text-sm text-gray-500 mb-4">Bạn đang chuẩn bị hủy đơn hàng này. Việc hủy đơn hàng do lỗi của Shop có thể làm tăng tỷ lệ đơn hàng không thành công.</p>
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">Lý do hủy (Bắt buộc)</label>
            <select 
              className="w-full border-gray-300 rounded-md shadow-sm focus:border-primary focus:ring focus:ring-primary/50 py-2 px-3"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            >
              <option value="">-- Chọn lý do --</option>
              <option value="Hết hàng">Hết hàng / Không đủ tồn kho</option>
              <option value="Khách hàng yêu cầu hủy">Khách hàng yêu cầu hủy</option>
              <option value="Sai thông tin giá">Sai thông tin giá / sản phẩm</option>
            </select>
          </div>
          <div className="mt-6 flex justify-end space-x-3">
            <Button variant="soft" onClick={() => setIsCancelModalOpen(false)}>Quay lại</Button>
            <Button variant="ghost" onClick={confirmCancel} disabled={mutation.isPending}>
              Xác nhận hủy
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
