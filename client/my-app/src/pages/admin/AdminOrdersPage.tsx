import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { sellerOrderControllerUpdateStatus, useSellerOrderControllerFindAllManage } from '../../api/hooks';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { formatDateTime, formatVND, orderStatusClass, orderStatusLabel } from '../../lib/format';
import clsx from 'clsx';

type OrderActionStatus = 'PENDING_PICKUP'|'PENDING_DELIVERY'|'DELIVERED'|'RETURNED'|'CANCELLED';
const next: Record<string, Array<{ status: OrderActionStatus; label: string; dangerous?: boolean }>> = {
  PENDING_CONFIRMATION: [{ status: 'PENDING_PICKUP', label: 'Xác nhận' }, { status: 'CANCELLED', label: 'Hủy', dangerous: true }],
  PENDING_PICKUP: [{ status: 'PENDING_DELIVERY', label: 'Bàn giao vận chuyển' }, { status: 'CANCELLED', label: 'Hủy', dangerous: true }],
  PENDING_DELIVERY: [{ status: 'DELIVERED', label: 'Đã giao' }, { status: 'RETURNED', label: 'Nhận trả hàng', dangerous: true }],
  DELIVERED: [{ status: 'RETURNED', label: 'Nhận trả hàng', dangerous: true }], RETURNED: [], CANCELLED: [],
};

export function AdminOrdersPage() {
  const client = useQueryClient(); const [params] = useSearchParams(); const [search, setSearch] = useState(params.get('q') ?? ''); const [status, setStatus] = useState(params.get('status') ?? '');
  const [action, setAction] = useState<{ id:number; status: OrderActionStatus; label:string } | null>(null); const [note, setNote] = useState('');
  const query = useSellerOrderControllerFindAllManage({ query: { select: r => r.data } }); const orders = query.data ?? [];
  const rows = useMemo(() => orders.filter(o => (!status || o.status === status) && (`${o.id} ${o.user?.name ?? ''} ${o.user?.email ?? ''}`).toLowerCase().includes(search.toLowerCase())), [orders, status, search]);
  const update = useMutation({ mutationFn: () => sellerOrderControllerUpdateStatus(action!.id, { status: action!.status, ...(note.trim() ? { reason: note.trim(), note: note.trim() } : {}) }), onSuccess: () => { client.invalidateQueries({ queryKey: ['/seller/orders'] }); toast.success('Đã cập nhật đơn hàng'); setAction(null); setNote(''); }, onError: () => toast.error('Không thể cập nhật trạng thái đơn') });
  return <div><div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="page-title">Vận hành đơn COD</h1><p className="mt-1 text-sm text-ink-soft">Theo dõi và xử lý toàn bộ đơn hàng của sàn.</p></div></div><div className="mt-5 flex flex-wrap gap-3"><input className="input max-w-sm" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Tìm mã đơn, khách hàng..."/><select className="input w-52" value={status} onChange={e=>setStatus(e.target.value)}><option value="">Tất cả trạng thái</option>{Object.keys(next).map(s=><option key={s} value={s}>{orderStatusLabel(s)}</option>)}</select></div><div className="mt-4 overflow-x-auto rounded-lg bg-white shadow-[var(--shadow-card)]"><table className="tbl min-w-[850px]"><thead><tr><th>Đơn</th><th>Khách hàng</th><th>COD</th><th>Trạng thái</th><th>Đặt lúc</th><th /></tr></thead><tbody>{rows.map(o=>{const total=o.snapshots.reduce((s,x)=>s+x.price*x.quantity,0); return <tr key={o.id}><td className="font-semibold">#{o.id}<p className="text-xs text-ink-soft">{o.snapshots.length} sản phẩm</p></td><td>{o.user?.name ?? '—'}<p className="text-xs text-ink-soft">{o.user?.email}</p></td><td className="tnum font-bold">{formatVND(total)}</td><td><span className={clsx('badge',orderStatusClass(o.status))}>{orderStatusLabel(o.status)}</span></td><td>{formatDateTime(o.createdAt)}</td><td><div className="flex justify-end gap-2">{(next[o.status]??[]).map(a=><button key={a.status} className={a.dangerous?'btn btn--sm btn--ghost text-error':'btn btn--sm btn--primary'} onClick={()=>setAction({id:o.id,status:a.status,label:a.label})}>{a.label}</button>)}</div></td></tr>})}</tbody></table>{!query.isPending&&!rows.length&&<p className="p-8 text-center text-sm text-ink-soft">Không có đơn phù hợp.</p>}</div>{action&&<Dialog open title={`${action.label} đơn #${action.id}`} onClose={()=>setAction(null)}><p className="mt-3 text-sm text-ink-soft">Thao tác này sẽ được lưu vào lịch sử đơn hàng.</p>{['CANCELLED','RETURNED'].includes(action.status)&&<textarea className="input mt-4 min-h-24" value={note} onChange={e=>setNote(e.target.value)} placeholder="Lý do bắt buộc"/>}<div className="mt-6 flex gap-3"><Button variant="ghost" wide onClick={()=>setAction(null)}>Quay lại</Button><Button wide disabled={['CANCELLED','RETURNED'].includes(action.status)&&!note.trim()} loading={update.isPending} onClick={()=>update.mutate()}>Xác nhận</Button></div></Dialog>}</div>;
}
