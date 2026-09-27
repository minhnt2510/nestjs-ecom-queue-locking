import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useNotificationControllerFindAll } from '../../api/hooks';
import { notificationLink, useNotificationConnection, useNotificationRealtime } from '../../lib/notification';
import { useAuth } from '../../auth/AuthContext';
import { Dropdown } from '../ui/Dropdown';

export function NotificationDropdown() {
  const { status } = useAuth();
  const authenticated = status === 'authenticated';

  useNotificationConnection(authenticated);
  useNotificationRealtime();

  const query = useNotificationControllerFindAll(
    { limit: 5 },
    { query: { enabled: authenticated } },
  );

  const notifications = query.data?.data?.data ?? [];
  const unreadCount = notifications.filter(n => !n.isRead).length;

  if (!authenticated) return null;

  return (
    <Dropdown
      trigger={({ toggle }) => (
        <button
          onClick={toggle}
          className="relative flex h-10 w-10 items-center justify-center rounded-sm text-white/90 transition-colors hover:bg-white/10 hover:text-white"
        >
          <Bell size={18} />
          {unreadCount > 0 && (
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500 shadow-[0_0_0_2px_var(--accent-strong)]" />
          )}
        </button>
      )}
      align="right"
    >
      {() => (
        <div>
          <div className="flex items-center justify-between border-b border-line p-3">
            <h3 className="font-semibold text-ink">Thông báo mới nhận</h3>
            <Link to="/notifications" className="text-xs text-blue-600 hover:underline">
              Xem tất cả
            </Link>
          </div>
          <div className="max-h-[320px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-sm text-ink-soft">
                Chưa có thông báo nào
              </div>
            ) : (
              notifications.map((n) => (
                <Link
                  key={n.id}
                  to={notificationLink(n.type, n.referenceId, n.referenceType)}
                  className={`block border-b border-line/50 p-3 text-sm transition-colors hover:bg-paper-emit ${
                    !n.isRead ? 'bg-blue-50/50' : ''
                  }`}
                >
                  <div className="font-medium text-ink">{n.title}</div>
                  <div className="mt-0.5 line-clamp-2 text-ink-soft">{n.message}</div>
                  <div className="mt-1 text-[11px] text-ink-soft/70">
                    {new Date(n.createdAt).toLocaleString('vi-VN')}
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      )}
    </Dropdown>
  );
}
