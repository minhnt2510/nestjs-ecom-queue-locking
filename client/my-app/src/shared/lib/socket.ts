import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { tokenStore } from '../../api/token';

import { socketTarget } from './socketTarget';

type ChatListener = (payload: unknown) => void;

const listeners: Record<'message' | 'read' | 'conversation', Set<ChatListener>> = {
  message: new Set(),
  read: new Set(),
  conversation: new Set(),
};

let socket: Socket | null = null;
let refCount = 0;

function fire(set: Set<ChatListener>, payload: unknown) {
  set.forEach((fn) => fn(payload));
}

export function connectChatSocket(): Socket {
  if (!socket) {
    const [url, extra] = socketTarget('/chat');
    socket = io(url, {
      ...extra,
      auth: { token: tokenStore.getAccessToken() },
      transports: ['websocket'],
    });
    socket.on('chat:message', (payload) => fire(listeners.message, payload));
    socket.on('chat:read', (payload) => fire(listeners.read, payload));
    socket.on('chat:conversation', (payload) => fire(listeners.conversation, payload));
    // Token hết hạn/đổi mới → nạp lại auth rồi kết nối lại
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

export function disconnectChatSocket() {
  socket?.disconnect();
}

export function onChatMessage(listener: ChatListener): () => void {
  listeners.message.add(listener);
  return () => listeners.message.delete(listener);
}

export function onChatRead(listener: ChatListener): () => void {
  listeners.read.add(listener);
  return () => listeners.read.delete(listener);
}

export function onChatConversation(listener: ChatListener): () => void {
  listeners.conversation.add(listener);
  return () => listeners.conversation.delete(listener);
}

const isChatQuery = (query: { queryKey: readonly unknown[] }) =>
  String(query.queryKey[0] ?? '').startsWith('/chat/conversations') ||
  query.queryKey[0] === '/chat/settings';

/** Kết nối socket khi enabled — đếm tham chiếu để nhiều màn dùng chung. */
export function useChatConnection(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    refCount += 1;
    connectChatSocket();
    return () => {
      refCount -= 1;
      if (refCount <= 0) disconnectChatSocket();
    };
  }, [enabled]);
}

/** Lắng nghe sự kiện chat → invalidate query liên quan. */
export function useChatRealtime() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const invalidate = () => {
      queryClient.invalidateQueries({ predicate: isChatQuery });
    };
    const offs = [
      onChatMessage(invalidate),
      onChatRead(invalidate),
      onChatConversation(invalidate),
    ];
    return () => offs.forEach((off) => off());
  }, [queryClient]);
}
