import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useChatControllerFindAll } from '../../../api/hooks';
import { onChatMessage, useChatConnection, useChatRealtime } from '../../../shared/lib/socket';

/**
 * Hộp thư chat dùng chung cho header người mua và menu người bán:
 * giữ kết nối socket, trả về tổng số tin chưa đọc (badge, cập nhật realtime)
 * và hiện toast "Tin nhắn mới" khi đang ở trang khác ngoài Chat.
 */
export function useChatInbox(opts: { enabled: boolean; myId: number; chatPath: string }) {
  const { enabled, myId, chatPath } = opts;
  useChatConnection(enabled);
  useChatRealtime();
  const chatQuery = useChatControllerFindAll({
    query: { select: (res) => res.data, enabled },
  });
  const unread = chatQuery.data?.reduce((sum, c) => sum + (c.unreadCount ?? 0), 0) ?? 0;

  const location = useLocation();
  const navigate = useNavigate();
  const onChatPage = location.pathname.startsWith('/chat') || location.pathname.startsWith('/seller/chat');
  useEffect(() => {
    if (!enabled || onChatPage) return;
    return onChatMessage((payload) => {
      const p = payload as {
        conversationId?: number;
        message?: { fromUserId?: number; content?: string; imageUrl?: string | null };
      };
      if (!p.conversationId || !p.message || p.message.fromUserId === myId) return;
      const preview = p.message.content?.trim() || (p.message.imageUrl ? '[Hình ảnh]' : 'Bạn có tin nhắn mới');
      toast('Tin nhắn mới', {
        id: `chat-${p.conversationId}`, // nhiều tin liên tiếp cùng hội thoại chỉ hiện 1 toast
        description: preview.length > 80 ? preview.slice(0, 80) + '…' : preview,
        action: { label: 'Xem', onClick: () => navigate(`${chatPath}?conversationId=${p.conversationId}`) },
      });
    });
  }, [enabled, onChatPage, myId, chatPath, navigate]);

  return { unread };
}
