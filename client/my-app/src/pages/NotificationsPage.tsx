import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2, Package, Star, Wallet, Info } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  useNotificationControllerFindAll,
  useNotificationControllerMarkAllRead,
  useNotificationControllerMarkRead,
} from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/ui/Button';

function getIcon(type: string) {
  switch (type) {
    case 'ORDER':
      return <Package size={20} className="text-blue-500" />;
    case 'WALLET':
      return <Wallet size={20} className="text-emerald-500" />;
    case 'REVIEW':
      return <Star size={20} className="text-amber-500" />;
    case 'SYSTEM':
      return <Info size={20} className="text-red-500" />;
    default:
      return <Info size={20} className="text-ink-soft" />;
  }
}

function getLink(type: string, referenceId: number | null) {
  if (!referenceId) return '#';
  switch (type) {
    case 'ORDER':
      return `/orders/${referenceId}`;
    case 'WALLET':
      return `/seller/finance`;
    case 'REVIEW':
      return `/seller/reviews`;
    default:
      return '#';
  }
}

export function NotificationsPage() {
  const { status } = useAuth();
  const queryClient = useQueryClient();
  const authenticated = status === 'authenticated';

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useNotificationControllerFindAll(
      { limit: 20 },
      { query: { enabled: authenticated } },
    );

  const markReadMutation = useNotificationControllerMarkRead();
  const markAllReadMutation = useNotificationControllerMarkAllRead();

  const notifications = data?.pages.flatMap((p) => p.data) ?? [];

  const handleMarkAllRead = () => {
    markAllReadMutation.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['/notifications'] });
      },
    });
  };

  const handleMarkRead = (id: number, isRead: boolean) => {
    if (isRead) return;
    markReadMutation.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ['/notifications'] });
        },
      },
    );
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-ink">Thông báo</h1>
        <Button
          variant="outline"
          size="sm"
          onClick={handleMarkAllRead}
          disabled={markAllReadMutation.isPending}
        >
          <Check size={16} className="mr-2" />
          Đánh dấu tất cả đã đọc
        </Button>
      </div>

      <div className="overflow-hidden rounded-md border border-line bg-white shadow-sm">
        {notifications.length === 0 ? (
          <div className="p-12 text-center text-ink-soft">
            <CheckCircle2 size={48} className="mx-auto mb-4 text-line-strong" />
            <p>Bạn chưa có thông báo nào</p>
          </div>
        ) : (
          <div className="divide-y divide-line">
            {notifications.map((n) => (
              <Link
                key={n.id}
                to={getLink(n.type, n.referenceId)}
                onClick={() => handleMarkRead(n.id, n.isRead)}
                className={`flex gap-4 p-4 transition-colors hover:bg-paper-emit ${
                  !n.isRead ? 'bg-blue-50/30' : ''
                }`}
              >
                <div className="mt-1 shrink-0">{getIcon(n.type)}</div>
                <div className="flex-1">
                  <div className="flex items-start justify-between gap-4">
                    <h3 className={`text-sm ${!n.isRead ? 'font-bold text-ink' : 'font-medium text-ink-soft'}`}>
                      {n.title}
                    </h3>
                    <span className="shrink-0 text-xs text-ink-soft/70">
                      {new Date(n.createdAt).toLocaleString('vi-VN')}
                    </span>
                  </div>
                  <p className={`mt-1 text-sm ${!n.isRead ? 'text-ink' : 'text-ink-soft'}`}>
                    {n.message}
                  </p>
                </div>
                {!n.isRead && (
                  <div className="flex items-center justify-center">
                    <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
                  </div>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>

      {hasNextPage && (
        <div className="mt-6 text-center">
          <Button
            variant="outline"
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
          >
            {isFetchingNextPage ? 'Đang tải...' : 'Tải thêm'}
          </Button>
        </div>
      )}
    </div>
  );
}
