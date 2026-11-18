import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { tokenStore } from '../../../api/token';
import { toast } from 'sonner';

import { socketTarget } from '../../../shared/lib/socketTarget';

type NotificationPayload = {
  id: number;
  type: string;
  title: string;
  message: string;
  /** Trang đích (server tính theo vai trò người nhận) */
  link: string | null;
  createdAt: string;
};

type UnreadCountPayload = { count: number };

/** UC14: tín hiệu đơn hàng vừa đổi trạng thái hoặc có mốc vận chuyển mới. */
type OrderUpdatedPayload = { orderId: number; status?: string; shipmentStatus?: string; at: string };


type NotificationListener = (payload: NotificationPayload) => void;
type UnreadCountListener = (payload: UnreadCountPayload) => void;
type OrderUpdatedListener = (payload: OrderUpdatedPayload) => void;

const listeners = {
  new: new Set<NotificationListener>(),
  unreadCount: new Set<UnreadCountListener>(),
  orderUpdated: new Set<OrderUpdatedListener>(),
};

let socket: Socket | null = null;
let refCount = 0;

export function connectNotificationSocket(): Socket {
  if (!socket) {
    const [url, extra] = socketTarget('/notifications');
    socket = io(url, {
      ...extra,
      auth: { token: tokenStore.getAccessToken() },
      transports: ['websocket'],
    });
    socket.on('notification:new', (payload: NotificationPayload) => {
      listeners.new.forEach((fn) => fn(payload));
      // Show toast directly
      toast(payload.title, { description: payload.message });
    });
    socket.on('notification:unread_count', (payload: UnreadCountPayload) => {
      listeners.unreadCount.forEach((fn) => fn(payload));
    });
    socket.on('order:updated', (payload: OrderUpdatedPayload) => {
      listeners.orderUpdated.forEach((fn) => fn(payload));
    });
    socket.on('connect_error', () => {
      if (!socket) return;
      const token = tokenStore.getAccessToken();
      const current = socket.auth as { token?: string } | undefined;
      if (current?.token !== token) {
        socket.auth = { token };
        socket.connect();
      }
    });
  }
  if (!socket.connected) {
    socket.auth = { token: tokenStore.getAccessToken() };
    socket.connect();
  }
  return socket;
}

export function disconnectNotificationSocket() {
  socket?.disconnect();
}

export function onNewNotification(listener: NotificationListener): () => void {
  listeners.new.add(listener);
  return () => listeners.new.delete(listener);
}

export function onUnreadCount(listener: UnreadCountListener): () => void {
  listeners.unreadCount.add(listener);
  return () => listeners.unreadCount.delete(listener);
}

export function onOrderUpdated(listener: OrderUpdatedListener): () => void {
  listeners.orderUpdated.add(listener);
  return () => listeners.orderUpdated.delete(listener);
}

export function useNotificationConnection(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    refCount += 1;
    connectNotificationSocket();
    return () => {
      refCount -= 1;
      if (refCount <= 0) disconnectNotificationSocket();
    };
  }, [enabled]);
}

const isNotificationQuery = (query: { queryKey: readonly unknown[] }) =>
  String(query.queryKey[0] ?? '').startsWith('/notifications');

/** Danh sách + chi tiết đơn (kể cả vận đơn) của người mua và shop: `/buyer/orders…`, `/seller/orders…`. */
const isOrderQuery = (query: { queryKey: readonly unknown[] }) => {
  const key = String(query.queryKey[0] ?? '');
  return key.startsWith('/buyer/orders') || key.startsWith('/seller/orders');
};

export function useNotificationRealtime() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const handleNewNotification = (payload: NotificationPayload) => {
      queryClient.invalidateQueries({ predicate: isNotificationQuery });
      
      // Invalidate relevant screens to make dashboard/lists real-time
      if (payload.type === 'ORDER') {
        queryClient.invalidateQueries({ predicate: isOrderQuery });
      } else if (payload.type === 'WALLET') {
        queryClient.invalidateQueries({ queryKey: ['/finance'] });
      } else if (payload.type === 'REVIEW') {
        queryClient.invalidateQueries({ queryKey: ['/manage/reviews'] });
      } else if (payload.type === 'PRODUCT') {
        queryClient.invalidateQueries({ queryKey: ['/manage/products'] });
        queryClient.invalidateQueries({ queryKey: ['/seller/inventory'] });
      }
    };

    const offs = [
      onNewNotification(handleNewNotification),
      // UC14: đơn đổi trạng thái / có mốc vận chuyển mới → tải lại danh sách và chi tiết đơn đang mở.
      onOrderUpdated(() => {
        queryClient.invalidateQueries({ predicate: isOrderQuery });
      }),
      onUnreadCount((payload) => {
        queryClient.setQueryData(['/notifications/unread-count'], payload);
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [queryClient]);
}
