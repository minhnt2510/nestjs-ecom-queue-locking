import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';

const socketOrigins = [
  process.env.FRONTEND_URL ?? 'http://localhost:5173',
  ...(process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean),
].filter(Boolean);

@Injectable()
@WebSocketGateway({
  namespace: '/notifications',
  cors: { origin: socketOrigins, credentials: true },
})
export class NotificationGateway implements OnGatewayInit, OnGatewayConnection {
  @WebSocketServer()
  server!: Server;

  constructor(private readonly jwtService: JwtService) {}

  afterInit(server: Server) {
    server.use((socket, next) => {
      const token = (socket.handshake.auth as { token?: string } | undefined)
        ?.token;
      if (!token) {
        next(new Error('unauthorized'));
        return;
      }
      this.jwtService
        .verifyAsync<AuthUser>(token)
        .then((user) => {
          socket.data.user = user;
          next();
        })
        .catch(() => next(new Error('unauthorized')));
    });
  }

  handleConnection(socket: Socket) {
    const user = socket.data.user as AuthUser | undefined;
    if (user) {
      socket.join(`user:${user.sub}`);
      socket.join(`shop:${user.shopId}`);
    }
  }

  /** Gửi thông báo tới một user cụ thể */
  emitToUser(userId: number, notification: unknown) {
    this.server.to(`user:${userId}`).emit('notification:new', notification);
  }

  /** Gửi thông báo tới toàn bộ shop (chủ shop + nhân viên) */
  emitToShop(shopId: number, notification: unknown) {
    this.server.to(`shop:${shopId}`).emit('notification:new', notification);
  }

  /**
   * UC14: báo đơn hàng vừa đổi trạng thái / có mốc vận chuyển mới để màn hình đơn tự tải lại.
   * Gửi cho người mua và cho shop của đơn (không tạo bản ghi thông báo).
   */
  emitOrderUpdated(
    target: { userId?: number | null; shopId?: number | null },
    payload: OrderUpdatedPayload,
  ) {
    if (target.userId)
      this.server.to(`user:${target.userId}`).emit('order:updated', payload);
    if (target.shopId)
      this.server.to(`shop:${target.shopId}`).emit('order:updated', payload);
  }

  /** Cập nhật số thông báo chưa đọc cho user */
  emitUnreadCount(userId: number, count: number) {
    this.server
      .to(`user:${userId}`)
      .emit('notification:unread_count', { count });
  }
}

export interface OrderUpdatedPayload {
  orderId: number;
  status?: string;
  shipmentStatus?: string;
  at: string;
}
