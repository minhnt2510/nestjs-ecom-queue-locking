import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { tokenStore } from '../api/token';
import { toast } from 'sonner';

import { socketTarget } from './socketTarget';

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

/** UC14: tín hiệu đơn hàng vừa đổi trạng thái hoặc có mốc vận chuyển mới. */
type OrderUpdatedPayload = { orderId: number; status?: string; shipmentStatus?: string; at: string };

/**
 * Trang đích của một thông báo, theo VAI TRÒ người đang xem: cùng một đơn hàng, người mua mở
 * `/orders/:id`, shop mở `/seller/orders/:id`, admin mở trang quản lý đơn toàn sàn.
 */
export function notificationLink(
  type: string,
  referenceId: number | null,
  referenceType: string | null,
  role: 'ADMIN' | 'SELLER' | 'USER' | null = 'USER',
) {
  const ref = referenceType ?? '';
  const id = referenceId;

  if (role === 'ADMIN') {
    if (ref === 'RISK_CASE' && id) return `/admin/risk?case=${id}`;
    if (ref === 'SELLER_APPLICATION') return '/admin/shops';
    if (ref === 'RETURN' && id) return `/admin/returns/${id}`;
    if (ref === 'RETURN' || ref === 'RETURN_ITEM') return '/admin/returns';
    if (ref === 'WITHDRAWAL' || type === 'WALLET') return '/admin/withdrawals';
    if (ref === 'CURATOR') return '/admin/curators';
    if (ref === 'CAMPAIGN') return '/admin/campaigns';
    if (ref === 'PRODUCT') return '/admin/moderation';
    if (ref === 'ORDER' || type === 'ORDER') return '/admin/orders';
    return '/notifications';
  }

  if (role === 'SELLER') {
    if (ref === 'ORDER' && id) return `/seller/orders/${id}`;
    // Mở đúng tab trạng thái của yêu cầu và cuộn tới nó (không chỉ tab mặc định "Chờ xử lý")
    if (ref === 'RETURN' && id) return `/seller/returns?focus=${id}`;
    if (ref === 'RETURN' || ref === 'RETURN_ITEM') return '/seller/returns';
    if (ref === 'WITHDRAWAL' || type === 'WALLET') return '/seller/finance';
    if (ref === 'REVIEW' || type === 'REVIEW') return '/seller/reviews';
    if (ref === 'CAMPAIGN') return '/seller/campaigns';
    if (ref === 'PROMOTION' || type === 'PROMOTION') return '/seller/promotions';
    if (ref === 'LOW_STOCK' || ref === 'SKU') return '/seller/inventory';
    if (ref === 'PRODUCT') return id ? `/seller/products/${id}/edit` : '/seller/products';
    if (ref === 'CURATOR') return '/curator';
    if (ref === 'USER' || type === 'FOLLOW') return '/seller/customers';
    if (ref === 'SELLER_POST') return '/feed';
    if (type === 'ORDER') return '/seller/orders';
    return '/notifications';
  }

  // Người mua
  if ((ref === 'ORDER' || type === 'ORDER') && id && ref !== 'RETURN' && ref !== 'PAYMENT_INTENT') return `/orders/${id}`;
  // Trả hàng: mở thẳng chi tiết đơn tại đúng yêu cầu (trang /returns/:id tra ra đơn)
  if (ref === 'RETURN' && id) return `/returns/${id}`;
  if (ref === 'RETURN' || ref === 'RETURN_ITEM' || ref === 'PAYMENT_INTENT') return '/orders';
  if (ref === 'PRODUCT' && id) return `/products/${id}`;
  if (ref === 'SHOP' && id) return `/shop/${id}`;
  if (ref === 'SELLER_POST') return '/feed';
  if (ref === 'CURATOR') return '/curator';
  return '/notifications';
}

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
      } else if (payload.referenceType === 'RISK_CASE') {
        queryClient.invalidateQueries({ queryKey: ['admin-risk-list'] });
        queryClient.invalidateQueries({ queryKey: ['admin-risk-summary'] });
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
