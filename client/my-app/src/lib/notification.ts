import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { tokenStore } from '../api/token';
import { toast } from 'sonner';

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

type NotificationPayload = {
  id: number;
  type: string;
  title: string;
  message: string;
  referenceId: number | null;
  referenceType: string | null;
  createdAt: string;
};

type UnreadCountPayload = { count: number };

export function notificationLink(type: string, referenceId: number | null, referenceType: string | null) {
  if (referenceType === 'RISK_CASE' && referenceId) return `/admin/risk?case=${referenceId}`;
  if (!referenceId) return '#';
  if (type === 'ORDER') return `/orders/${referenceId}`;
  if (type === 'WALLET') return '/seller/finance';
  if (type === 'REVIEW') return '/seller/reviews';
  return '#';
}

type NotificationListener = (payload: NotificationPayload) => void;
type UnreadCountListener = (payload: UnreadCountPayload) => void;

const listeners = {
  new: new Set<NotificationListener>(),
  unreadCount: new Set<UnreadCountListener>(),
};

let socket: Socket | null = null;
let refCount = 0;

export function connectNotificationSocket(): Socket {
  if (!socket) {
    socket = io(`${BASE}/notifications`, {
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

export function useNotificationRealtime() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const handleNewNotification = (payload: NotificationPayload) => {
      queryClient.invalidateQueries({ predicate: isNotificationQuery });
      
      // Invalidate relevant screens to make dashboard/lists real-time
      if (payload.type === 'ORDER') {
        queryClient.invalidateQueries({ queryKey: ['/buyer/orders'] });
        queryClient.invalidateQueries({ queryKey: ['/seller/orders'] });
        queryClient.invalidateQueries({ queryKey: ['/seller/orders/search'] });
      } else if (payload.type === 'WALLET') {
        queryClient.invalidateQueries({ queryKey: ['/finance'] });
      } else if (payload.type === 'REVIEW') {
        queryClient.invalidateQueries({ queryKey: ['/manage/reviews'] });
      } else if (payload.type === 'PRODUCT') {
        queryClient.invalidateQueries({ queryKey: ['/manage/products'] });
        queryClient.invalidateQueries({ queryKey: ['/seller/inventory'] });
      } else if (payload.referenceType === 'RISK_CASE') {
        queryClient.invalidateQueries({ queryKey: ['admin-risk-list'] });
        queryClient.invalidateQueries({ queryKey: ['admin-risk-summary'] });
      }
    };

    const offs = [
      onNewNotification(handleNewNotification),
      onUnreadCount((payload) => {
        queryClient.setQueryData(['/notifications/unread-count'], payload);
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [queryClient]);
}
