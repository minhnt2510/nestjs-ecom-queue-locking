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

// dotenv đã nạp trước khi module này được import (main.ts `import 'dotenv/config'`)
const socketOrigins = [
  process.env.FRONTEND_URL ?? 'http://localhost:5173',
  ...(process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean),
].filter(Boolean);

@Injectable()
@WebSocketGateway({
  namespace: '/chat',
  cors: { origin: socketOrigins, credentials: true },
})
export class ChatGateway implements OnGatewayInit, OnGatewayConnection {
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
      socket.join(`user:${user.shopId}`);
    }
  }

  private emitToParticipants(
    event: string,
    payload: unknown,
    buyerId: number,
    sellerId: number,
  ) {
    this.server
      .to(`user:${buyerId}`)
      .to(`user:${sellerId}`)
      .emit(event, payload);
  }

  emitMessage(
    conversationId: number,
    message: unknown,
    buyerId: number,
    sellerId: number,
  ) {
    this.emitToParticipants(
      'chat:message',
      { conversationId, message },
      buyerId,
      sellerId,
    );
  }

  emitRead(
    conversationId: number,
    byUserId: number,
    buyerId: number,
    sellerId: number,
  ) {
    this.emitToParticipants(
      'chat:read',
      { conversationId, byUserId },
      buyerId,
      sellerId,
    );
  }

  emitConversation(conversationId: number, buyerId: number, sellerId: number) {
    this.emitToParticipants(
      'chat:conversation',
      { conversationId },
      buyerId,
      sellerId,
    );
  }
}
