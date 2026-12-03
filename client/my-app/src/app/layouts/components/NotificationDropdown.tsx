import { Link } from 'react-router-dom';
import { 
  Bell, 
  ShoppingBag, 
  CircleDollarSign, 
  UserCheck, 
  AlertTriangle, 
  CheckCheck,
  ChevronRight,
  Sparkles
} from 'lucide-react';
import { useQueryClient, useMutation } from '@tanstack/react-query';
import { 
  useNotificationControllerFindAll,
  notificationControllerMarkRead,
  notificationControllerMarkAllRead
} from '@/api/hooks';
import { useNotificationConnection, useNotificationRealtime } from '@/features/notifications/utils/notification';
import { useAuth } from '@/features/auth/context/AuthContext';
import { Dropdown } from '@/components/ui/Dropdown';
import clsx from 'clsx';
import { tr } from '@/lib/i18n';

export function NotificationDropdown() {
  const { status } = useAuth();
  const authenticated = status === 'authenticated';
  const queryClient = useQueryClient();

  useNotificationConnection(authenticated);
  useNotificationRealtime();

  const query = useNotificationControllerFindAll(
    { limit: 8 },
    { query: { enabled: authenticated } },
  );

  const notifications = query.data?.data?.data ?? [];
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markReadMutation = useMutation({
    mutationFn: (id: number) => notificationControllerMarkRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        predicate: (q) => String(q.queryKey[0] ?? '').startsWith('/notifications'),
      });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => notificationControllerMarkAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({
        predicate: (q) => String(q.queryKey[0] ?? '').startsWith('/notifications'),
      });
    },
  });

  if (!authenticated) return null;

  const getNotificationIcon = (type: string, title: string) => {
    const t = (type + ' ' + title).toUpperCase();
    if (t.includes('ORDER') || t.includes('ĐƠN HÀNG')) {
      return { icon: ShoppingBag, color: 'text-ink', bg: 'bg-paper-emit border-line' };
    }
    if (t.includes('WALLET') || t.includes('DOANH THU') || t.includes('FINANCE')) {
      return { icon: CircleDollarSign, color: 'text-success', bg: 'bg-success/10 border-success/30' };
    }
    if (t.includes('FOLLOW') || t.includes('THEO DÕI') || t.includes('USER')) {
      return { icon: UserCheck, color: 'text-ink', bg: 'bg-paper-emit border-line' };
    }
    if (t.includes('ALERT') || t.includes('CẢNH BÁO') || t.includes('STOCK')) {
      return { icon: AlertTriangle, color: 'text-gold-strong', bg: 'bg-gold-soft border-gold/30' };
    }
    return { icon: Sparkles, color: 'text-accent', bg: 'bg-accent/10 border-accent/20' };
  };

  const formatRelativeTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

      if (diffMins < 1) return tr('app.vua_xong');
      if (diffMins < 60) return tr('app.phut_truoc', { diffMins: diffMins });
      if (diffHours < 24) return tr('app.gio_truoc', { diffHours: diffHours });

      return date.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <Dropdown
      trigger={({ toggle }) => (
        <button
          onClick={toggle}
          className="relative flex h-9 w-9 items-center justify-center rounded-full text-ink-soft hover:bg-paper-emit hover:text-accent transition-colors"
          title={tr('app.thong_bao')}
        >
          <Bell size={19} />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-black text-white shadow-xs animate-pulse">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      )}
      align="right"
    >
      {({ close }) => (
        <div className="w-80 sm:w-96 rounded-2xl border border-line bg-white shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-line p-3.5 bg-paper-emit/80">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm text-ink">{tr('app.thong_bao')}</h3>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-extrabold bg-accent/10 text-accent rounded-full">
                  {unreadCount} {tr('app.moi')}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <button
                  onClick={() => markAllReadMutation.mutate()}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-soft hover:text-accent transition-colors"
                  title={tr('app.danh_dau_tat_ca_da_doc')}
                >
                  <CheckCheck size={14} />
                  <span>{tr('app.da_doc')}</span>
                </button>
              )}
              <Link 
                to="/notifications" 
                onClick={close} 
                className="text-xs font-bold text-accent hover:underline flex items-center gap-0.5"
              >
                {tr('app.xem_tat_ca')}
              </Link>
            </div>
          </div>

          {/* List */}
          <div className="max-h-[360px] overflow-y-auto divide-y divide-line/60">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-ink-soft flex flex-col items-center justify-center gap-2">
                <Bell size={24} className="text-ink-soft/40" />
                <span>{tr('app.hien_chua_co_thong_bao_moi')}</span>
              </div>
            ) : (
              notifications.map((n) => {
                const iconMeta = getNotificationIcon(n.type, n.title);
                const IconComponent = iconMeta.icon;
                // Trang đích do server tính theo vai trò người nhận
                const link = n.link ?? '/notifications';

                return (
                  <Link
                    key={n.id}
                    to={link}
                    onClick={() => {
                      if (!n.isRead) markReadMutation.mutate(n.id);
                      close();
                    }}
                    className={clsx(
                      'group flex items-start gap-3 p-3.5 text-xs transition-colors hover:bg-paper-emit relative',
                      !n.isRead ? 'bg-accent/5 font-medium' : 'bg-white'
                    )}
                  >
                    {!n.isRead && (
                      <span className="absolute left-0 top-0 bottom-0 w-1 bg-accent rounded-r" />
                    )}
                    <div className={clsx('p-2 rounded-xl border shrink-0 mt-0.5', iconMeta.bg, iconMeta.color)}>
                      <IconComponent size={16} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-ink truncate group-hover:text-accent transition-colors">
                          {n.title}
                        </span>
                        <span className="text-[10px] text-ink-soft/70 shrink-0">
                          {formatRelativeTime(n.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-ink-soft line-clamp-2 leading-relaxed">
                        {n.message}
                      </p>
                    </div>
                  </Link>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-line p-2.5 bg-paper-emit/50 text-center">
            <Link
              to="/notifications"
              onClick={close}
              className="inline-flex items-center gap-1 text-xs font-bold text-ink-soft hover:text-accent transition-colors"
            >
              <span>{tr('app.mo_trang_trung_tam_thong_bao')}</span>
              <ChevronRight size={14} />
            </Link>
          </div>
        </div>
      )}
    </Dropdown>
  );
}
