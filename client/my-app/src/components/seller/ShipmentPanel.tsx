import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { errorMessage } from '../../auth/AuthContext';
import {
  areaControllerList,
  sellerShipmentControllerCancel,
  sellerShipmentControllerCreate,
  sellerShipmentControllerSimulate,
} from '../../api/hooks';
import type { SellerShipmentControllerSimulateBody } from '../../api/hooks';
import { formatVND, shipmentStatusLabel } from '../../lib/format';
import { Button } from '../ui/Button';
import { ShipmentTracking, type ShipmentView } from '../ShipmentTracking';

type SimStatus = SellerShipmentControllerSimulateBody['status'];

/** Mốc hãng có thể báo tiếp (khớp SHIP_FLOW phía server). */
const NEXT_SIM: Record<string, SimStatus[]> = {
  CREATED: ['PICKING'],
  PICKING: ['IN_TRANSIT', 'FAILED'],
  IN_TRANSIT: ['DELIVERED', 'FAILED'],
  FAILED: ['IN_TRANSIT', 'RETURNING'],
  RETURNING: ['RETURNED'],
};
const SIM_LABEL: Record<SimStatus, string> = {
  PICKING: 'Shipper lấy hàng',
  IN_TRANSIT: 'Đang vận chuyển / giao lại',
  DELIVERED: 'Giao thành công',
  FAILED: 'Giao thất bại',
  RETURNING: 'Bắt đầu hoàn hàng',
  RETURNED: 'Đã hoàn về shop',
};

export interface ShipmentPanelOrder {
  id: number;
  status: string;
  shippingName?: string | null;
  shippingPhone?: string | null;
  shippingAddress?: string | null;
  totalAmount?: number | null;
  paymentMethod?: string | null;
  shipment?: (ShipmentView & {
    fee: number;
    codAmount: number;
    weightGram: number;
    fromProvinceCode: string | null;
    toProvinceCode: string | null;
  }) | null;
}

/**
 * GĐ3: vận đơn của đơn hàng phía shop — tạo vận đơn qua hãng (mô phỏng), in nhãn,
 * mô phỏng hành trình và xem các mốc. Trạng thái đơn tự đổi theo mốc (job nền, ~1–2 giây).
 */
export function ShipmentPanel({ order }: { order: ShipmentPanelOrder }) {
  const queryClient = useQueryClient();
  const { data: areas = [] } = useQuery({
    queryKey: ['/areas'],
    queryFn: () => areaControllerList().then((r) => r.data),
    staleTime: 600_000,
  });
  const areaName = (code: string | null | undefined) => areas.find((a) => a.code === code)?.name ?? code ?? '—';
  const shipment = order.shipment && order.shipment.status !== 'CANCELLED' ? order.shipment : null;

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: [`/seller/orders/${order.id}`] });
    queryClient.invalidateQueries({ queryKey: ['/seller/orders'] });
    queryClient.invalidateQueries({ queryKey: ['/seller/orders/search'] });
  };
  // Trạng thái đơn đổi qua job nền sau mỗi mốc: tải lại thêm một lần sau ít giây.
  const refreshSoon = () => {
    refresh();
    window.setTimeout(refresh, 2500);
  };

  // Chờ hãng cấp mã vận đơn (job nền) thì hỏi lại định kỳ.
  const waitingCode = !!shipment && !shipment.trackingCode;
  useEffect(() => {
    if (!waitingCode) return;
    const t = window.setInterval(refresh, 2000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waitingCode, order.id]);

  const onError = (err: unknown) => {
    refresh();
    toast.error(errorMessage(err));
  };
  const create = useMutation({
    mutationFn: () => sellerShipmentControllerCreate(order.id),
    onSuccess: () => {
      toast.success('Đã tạo vận đơn, đang lấy mã từ hãng');
      refresh();
    },
    onError,
  });
  const cancel = useMutation({
    mutationFn: () => sellerShipmentControllerCancel(order.id),
    onSuccess: () => {
      toast.success('Đã hủy vận đơn');
      refresh();
    },
    onError,
  });
  const simulate = useMutation({
    mutationFn: (status: SimStatus) => sellerShipmentControllerSimulate(order.id, { status }),
    onSuccess: (_r, status) => {
      toast.success(`Hãng báo: ${SIM_LABEL[status]}`);
      refreshSoon();
    },
    onError,
  });

  const printLabel = () => {
    if (!shipment?.trackingCode) return;
    const w = window.open('', '_blank', 'width=480,height=640');
    if (!w) return;
    const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    w.document.write(`<!doctype html><meta charset="utf-8"><title>Nhãn ${esc(shipment.trackingCode)}</title>
<style>body{font-family:Arial,sans-serif;margin:16px}.box{border:2px solid #000;padding:12px}h1{font-size:22px;margin:0 0 4px;font-family:monospace;letter-spacing:2px}
.row{border-top:1px dashed #000;padding:8px 0}.big{font-size:18px;font-weight:bold}small{color:#333}</style>
<div class="box"><small>Hãng vận chuyển mô phỏng (SIM)</small><h1>${esc(shipment.trackingCode)}</h1>
<div class="row"><small>Đơn hàng</small><div class="big">#${order.id}</div></div>
<div class="row"><small>Người nhận</small><div class="big">${esc(order.shippingName)} — ${esc(order.shippingPhone)}</div><div>${esc(order.shippingAddress)}</div><div><b>${esc(areaName(shipment.toProvinceCode))}</b></div></div>
<div class="row"><small>Lấy hàng tại</small><div>${esc(areaName(shipment.fromProvinceCode))}</div></div>
<div class="row"><small>Khối lượng</small> ${shipment.weightGram} g &nbsp; <small>Thu hộ (COD)</small> <span class="big">${esc(formatVND(shipment.codAmount))}</span></div></div>
<script>window.onload=()=>window.print()</script>`);
    w.document.close();
  };

  if (!shipment) {
    return (
      <div className="space-y-3 text-sm">
        {order.shipment?.status === 'CANCELLED' && <p className="text-ink-soft">Vận đơn trước đã hủy.</p>}
        {order.status === 'PENDING_PICKUP' ? (
          <>
            <p className="text-ink-soft">Tạo vận đơn để hãng đến lấy hàng. Trạng thái đơn sẽ tự cập nhật theo hành trình.</p>
            <Button className="w-full" loading={create.isPending} onClick={() => create.mutate()}>
              Tạo vận đơn
            </Button>
          </>
        ) : (
          <p className="text-ink-soft">
            {order.status === 'PENDING_CONFIRMATION' ? 'Xác nhận đơn (Chuẩn bị hàng) trước khi tạo vận đơn.' : 'Đơn không giao qua hãng.'}
          </p>
        )}
      </div>
    );
  }

  const next = shipment.trackingCode ? (NEXT_SIM[shipment.status] ?? []) : [];
  return (
    <div className="space-y-4 text-sm">
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
        <dt className="text-ink-soft">Tuyến</dt>
        <dd>{areaName(shipment.fromProvinceCode)} → {areaName(shipment.toProvinceCode)}</dd>
        <dt className="text-ink-soft">Khối lượng</dt>
        <dd>{shipment.weightGram.toLocaleString('vi-VN')} g</dd>
        <dt className="text-ink-soft">Phí ship</dt>
        <dd>{formatVND(shipment.fee)}</dd>
        <dt className="text-ink-soft">Thu hộ (COD)</dt>
        <dd>{formatVND(shipment.codAmount)}</dd>
      </dl>
      <ShipmentTracking shipment={shipment} />
      <div className="flex flex-wrap gap-2">
        <Button variant="soft" disabled={!shipment.trackingCode} onClick={printLabel}>
          In nhãn
        </Button>
        {shipment.status === 'CREATED' && (
          <Button variant="ghost" loading={cancel.isPending} onClick={() => cancel.mutate()}>
            Hủy vận đơn
          </Button>
        )}
      </div>
      {next.length > 0 && (
        <div className="rounded-lg border border-dashed border-line p-3">
          <p className="mb-2 text-xs font-semibold text-ink-soft">
            Mô phỏng hãng báo mốc (demo) — hiện: {shipmentStatusLabel(shipment.status)}
          </p>
          <div className="flex flex-wrap gap-2">
            {next.map((s) => (
              <Button key={s} variant="soft" disabled={simulate.isPending} onClick={() => simulate.mutate(s)}>
                {SIM_LABEL[s]}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
