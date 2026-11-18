import { CustomerProfileCard } from '@/features/seller/components/customers/CustomerProfileCard';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import {
  ArrowLeft,
  MessageCircle,
  Send
} from 'lucide-react';
import {
  chatControllerCreate,
  chatControllerMarkRead,
  chatControllerSend,
  useChatControllerFindAll,
  useChatControllerFindOne,
  useChatControllerMessages,
  type ChatControllerCreateBody,
  type ChatControllerFindAll200Item,
  type ChatControllerSendBody,
} from '@/api/hooks';
import { errorMessage, useAuth } from '@/features/auth/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { useChatConnection, useChatRealtime, onChatMessage } from '@/lib/socket';
import { Avatar, timeLabel, lastMessagePreview, MessageBubble } from "@/features/chat/components/MessageBubble";
import { SettingsCard } from "@/features/chat/components/ChatSettingsCard";

export function ChatPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const activeId = params.get('conversationId') ? Number(params.get('conversationId')) : null;
  const sellerId = params.get('sellerId') ? Number(params.get('sellerId')) : null;
  const productId = params.get('productId') ? Number(params.get('productId')) : null;
  const isSellerView = user?.role === 'SELLER';

  // Đảm bảo Seller không bị lạc vào /chat (giao diện Buyer) mà luôn ở /seller/chat
  useEffect(() => {
    if (user?.role === 'SELLER' && !location.pathname.startsWith('/seller')) {
      navigate('/seller/chat' + location.search, { replace: true });
    }
  }, [user?.role, location.pathname, location.search, navigate]);

  useChatConnection(true);
  useChatRealtime();

  const conversationsQuery = useChatControllerFindAll({
    query: { select: (res) => res.data },
  });
  const conversations = conversationsQuery.data ?? [];

  const messagesQuery = useChatControllerMessages(
    activeId ?? 0,
    { page: '1', limit: '50' },
    { query: { enabled: Boolean(activeId), select: (res) => res.data } },
  );
  const messages = messagesQuery.data?.data ?? [];

  const active = conversations.find((c) => c.id === activeId) ?? null;

  const findOneQuery = useChatControllerFindOne(activeId ?? 0, {
    query: { enabled: Boolean(activeId) && isSellerView, select: (res) => res.data },
  });

  const [text, setText] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const triedCreateRef = useRef(false);

  // Buyer mở từ sản phẩm: /chat?sellerId=&productId= → tạo hội thoại
  const createMutation = useMutation({
    mutationFn: (body: ChatControllerCreateBody) => chatControllerCreate(body),
    onSuccess: ({ data }) => {
      queryClient.invalidateQueries({ queryKey: ['/chat/conversations'] });
      setParams({ conversationId: String(data.id) }, { replace: true });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  useEffect(() => {
    if (!sellerId || activeId || triedCreateRef.current) return;
    triedCreateRef.current = true;
    createMutation.mutate({ sellerId, productId: productId ?? undefined });
  }, [sellerId, activeId, productId, createMutation]);

  // Đánh dấu đã đọc khi mở hội thoại + khi có tin mới trong lúc mở —
  // CHỈ khi người dùng thực sự đang nhìn trang (tab hiển thị và cửa sổ đang focus).
  // Trước đây tab để mở ở nền vẫn tự đánh dấu đã đọc → badge tin nhắn ở tab khác về 0.
  useEffect(() => {
    if (!activeId) return;
    let pending = false;
    const isWatching = () => document.visibilityState === 'visible' && document.hasFocus();
    const markRead = () => {
      if (!isWatching()) {
        pending = true;
        return;
      }
      pending = false;
      chatControllerMarkRead(activeId)
        .then(() => queryClient.invalidateQueries({ queryKey: ['/chat/conversations'] }))
        .catch(() => {});
    };
    const resume = () => {
      if (pending) markRead();
    };
    markRead();
    const off = onChatMessage((payload) => {
      const p = payload as { conversationId?: number };
      if (p.conversationId === activeId) markRead();
    });
    window.addEventListener('focus', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      off();
      window.removeEventListener('focus', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [activeId, queryClient]);

  // Cuộn xuống tin mới nhất
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, activeId]);

  const sendMutation = useMutation({
    mutationFn: ({ id, body }: { id: number; body: ChatControllerSendBody }) =>
      chatControllerSend(id, body),
    onSuccess: (_data, vars) => {
      setText('');
      queryClient.invalidateQueries({ queryKey: [`/chat/conversations/${vars.id}/messages`] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const content = text.trim();
    if (!activeId || !content) return;
    sendMutation.mutate({ id: activeId, body: { content } });
  };

  const otherUser = (c: ChatControllerFindAll200Item) =>
    c.buyerId === user?.id ? c.seller : c.buyer;

  const displayName = (c: ChatControllerFindAll200Item) =>
    otherUser(c).shopName ?? otherUser(c).name;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6">
      <h1 className="page-title">Tin nhắn</h1>
      <div className="mt-4 grid h-[72svh] overflow-hidden rounded-lg bg-white shadow-[var(--shadow-card)] lg:grid-cols-[320px_1fr]">
        {/* danh sách hội thoại */}
        <aside
          className={clsx(
            'flex flex-col overflow-hidden border-r border-line',
            activeId && 'hidden lg:flex',
          )}
        >
          <div className="border-b border-line px-4 py-3">
            <p className="label-caps">Hội thoại</p>
          </div>
          <div className="flex-1 overflow-y-auto">
            {conversationsQuery.isPending ? (
              <p className="p-6 text-sm text-ink-soft">Đang tải hội thoại…</p>
            ) : conversations.length === 0 ? (
              <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
                <MessageCircle size={28} className="text-ink-soft/40" aria-hidden />
                <p className="text-sm font-semibold text-ink">Chưa có hội thoại nào</p>
                <p className="text-xs leading-relaxed text-ink-soft">
                  Mở trang sản phẩm và bấm «Chat với người bán» để bắt đầu.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {conversations.map((c) => {
                  const other = otherUser(c);
                  const unread = c.unreadCount ?? 0;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => setParams({ conversationId: String(c.id) })}
                        className={clsx(
                          'flex w-full items-center gap-3 px-4 py-3 text-left transition-colors',
                          activeId === c.id ? 'bg-accent-soft/50' : 'hover:bg-paper-emit',
                        )}
                      >
                        <Avatar name={other.name} avatar={other.avatar} className="h-10 w-10" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-sm font-semibold text-ink">
                              {displayName(c)}
                            </span>
                            <span className="shrink-0 text-[11px] text-ink-soft">
                              {timeLabel(c.lastMessageAt)}
                            </span>
                          </span>
                          <span className="mt-0.5 flex items-center justify-between gap-2">
                            <span className="truncate text-xs text-ink-soft">
                              {lastMessagePreview(c.lastMessage ?? null)}
                            </span>
                            {unread > 0 && (
                              <span className="tnum grid h-4 min-w-4 shrink-0 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-white">
                                {unread > 99 ? '99+' : unread}
                              </span>
                            )}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* thread */}
        <section className={clsx('flex min-h-0 flex-col', !activeId && 'hidden lg:flex')}>
          {!activeId ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
              <MessageCircle size={32} className="text-ink-soft/30" aria-hidden />
              <p className="text-sm font-medium text-ink-soft">
                Chọn một hội thoại để bắt đầu trò chuyện
              </p>
            </div>
          ) : (
            <>
              {/* header */}
              <div className="flex items-center gap-3 border-b border-line px-4 py-3">
                <button
                  type="button"
                  className="btn btn--ghost btn--icon lg:hidden"
                  onClick={() => setParams({}, { replace: true })}
                  aria-label="Quay lại danh sách"
                >
                  <ArrowLeft size={18} aria-hidden />
                </button>
                {active && (
                  <>
                    <Avatar
                      name={otherUser(active).name}
                      avatar={otherUser(active).avatar}
                      className="h-9 w-9"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">
                        {displayName(active)}
                      </p>
                    </div>
                  </>
                )}
              </div>

              {/* tin nhắn */}
              <div className="flex-1 space-y-4 overflow-y-auto bg-paper-emit/40 px-4 py-4">
                {messagesQuery.isPending ? (
                  <p className="text-center text-sm text-ink-soft">Đang tải tin nhắn…</p>
                ) : messages.length === 0 ? (
                  <p className="text-center text-sm text-ink-soft">Chưa có tin nhắn nào</p>
                ) : (
                  messages.map((m) => (
                    <MessageBubble
                      key={m.id}
                      message={m}
                      mine={m.senderId === user?.id}
                      isSeller={isSellerView}
                      activeProductId={productId}
                    />
                  ))
                )}
                <div ref={bottomRef} />
              </div>

              {/* GĐ7.4: hồ sơ khách mở ngay trong chat */}
              {isSellerView && active && (
                <details className="border-t border-line px-4 py-2">
                  <summary className="cursor-pointer text-sm font-medium text-ink">Hồ sơ khách</summary>
                  <div className="pt-2">
                    <CustomerProfileCard userId={active.buyerId} compact />
                  </div>
                </details>
              )}

              {/* seller: cài đặt auto-reply của hội thoại đang mở */}
              {isSellerView && active && (
                <div className="border-t border-line px-4 py-3">
                  <SettingsCard
                    conversation={findOneQuery.data ?? active}
                  />
                </div>
              )}

              {/* input */}
              <form onSubmit={submit} className="flex items-end gap-2 border-t border-line px-4 py-3">
                <textarea
                  className="input min-h-10 flex-1 resize-none"
                  rows={1}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Nhập tin nhắn…"
                  maxLength={2000}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                />
                <Button type="submit" loading={sendMutation.isPending} disabled={!text.trim()}>
                  <Send size={15} aria-hidden />
                  Gửi
                </Button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
