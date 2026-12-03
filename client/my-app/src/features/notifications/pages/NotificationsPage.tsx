import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2, Info, Package, Star, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { notificationControllerFindAll, notificationControllerMarkAllRead, notificationControllerMarkRead } from '@/api/hooks';
import { useAuth } from '@/features/auth/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { tr } from '@/lib/i18n';

function getIcon(type: string) {
  if (type === 'ORDER') return <Package size={20} className="text-ink-soft" />;
  if (type === 'WALLET') return <Wallet size={20} className="text-success" />;
  if (type === 'REVIEW') return <Star size={20} className="text-gold-strong" />;
  return <Info size={20} className="text-ink-soft" />;
}

export function NotificationsPage() {
  const { status } = useAuth();
  const queryClient = useQueryClient();
  const notificationsQuery = useQuery({
    queryKey: ['/notifications', { limit: 20 }],
    queryFn: async () => (await notificationControllerFindAll({ limit: 20 })).data,
    enabled: status === 'authenticated',
  });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['/notifications'] });
  const markReadMutation = useMutation({ mutationFn: (id: number) => notificationControllerMarkRead(id), onSuccess: invalidate });
  const markAllReadMutation = useMutation({ mutationFn: () => notificationControllerMarkAllRead(), onSuccess: invalidate });
  const notifications = notificationsQuery.data?.data ?? [];

  return <div className="mx-auto max-w-3xl px-4 py-8">
    <div className="mb-6 flex items-center justify-between"><h1 className="text-2xl font-bold text-ink">{tr('notifications.thong_bao')}</h1><Button variant="ghost" onClick={() => markAllReadMutation.mutate()} disabled={markAllReadMutation.isPending}><Check size={16} className="mr-2" />{tr('notifications.danh_dau_tat_ca_da_doc')}</Button></div>
    <div className="overflow-hidden rounded-md border border-line bg-white shadow-sm">
      {notifications.length === 0 ? <div className="p-12 text-center text-ink-soft"><CheckCircle2 size={48} className="mx-auto mb-4 text-line-strong" /><p>{tr('notifications.ban_chua_co_thong_bao_nao')}</p></div> : <div className="divide-y divide-line">{notifications.map((notification) => <Link key={notification.id} to={notification.link ?? '/notifications'} onClick={() => !notification.isRead && markReadMutation.mutate(notification.id)} className={`flex gap-4 p-4 transition-colors hover:bg-paper-emit ${!notification.isRead ? 'bg-paper-emit/30' : ''}`}><div className="mt-1 shrink-0">{getIcon(notification.type)}</div><div className="flex-1"><div className="flex items-start justify-between gap-4"><h3 className={`text-sm ${!notification.isRead ? 'font-bold text-ink' : 'font-medium text-ink-soft'}`}>{notification.title}</h3><span className="shrink-0 text-xs text-ink-soft/70">{new Date(notification.createdAt).toLocaleString('vi-VN')}</span></div><p className={`mt-1 text-sm ${!notification.isRead ? 'text-ink' : 'text-ink-soft'}`}>{notification.message}</p></div>{!notification.isRead && <div className="flex items-center justify-center"><span className="h-2.5 w-2.5 rounded-full bg-ink-soft" /></div>}</Link>)}</div>}
    </div>
  </div>;
}
