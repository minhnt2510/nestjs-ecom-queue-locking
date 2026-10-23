import { CustomerProfileCard } from '../../components/seller/CustomerProfileCard';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { ArrowLeft, Bot, CheckCircle2, Copy, ExternalLink, Loader2, MessageCircle, Percent, Send, ShoppingBag, Sparkles, Tag, XCircle } from 'lucide-react';
import {
  cartControllerAddItem,
  chatControllerCreate,
  chatControllerMarkRead,
  chatControllerSend,
  chatControllerUpdateSettings,
  getCartControllerGetCartQueryKey,
  productControllerFindById,
  promotionControllerCreate,
  useChatControllerFindAll,
  useChatControllerFindOne,
  useChatControllerMessages,
  type ChatControllerCreateBody,
  type ChatControllerFindAll200Item,
  type ChatControllerMessages200DataItem,
  type ChatControllerSendBody,
} from '../../api/hooks';
import { errorMessage, useAuth } from '../../auth/AuthContext';
import { Button } from '../../components/ui/Button';
import { useChatConnection, useChatRealtime, onChatMessage } from '../../lib/socket';
import { formatVND, imageUrl } from "../../lib/format";

function Avatar({ name, avatar, className }: { name: string; avatar: string | null; className?: string }) {
  return avatar ? (
    <img src={imageUrl(avatar)} alt={name} className={clsx('rounded-full object-cover', className)} />
  ) : (
    <span
      className={clsx(
        'grid shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent',
        className,
      )}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

function timeLabel(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const hm = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  return sameDay ? hm : d.toLocaleDateString('vi-VN');
}

function lastMessagePreview(m: ChatControllerMessages200DataItem | null): string {
  if (!m) return 'Chưa có tin nhắn';
  if (m.content) return m.content;
  if (m.imageUrl) return '[Ảnh]';
  if (m.voucherCode) return '[Mã giảm giá]';
  if (m.productId) return '[Sản phẩm]';
  return '';
}

function MessageBubble({
  message,
  mine,
  conversationId,
  isSeller,
  activeProductId,
  onQuickReply,
}: {
  message: ChatControllerMessages200DataItem;
  mine: boolean;
  conversationId: number | null;
  isSeller: boolean;
  activeProductId?: number | null;
  onQuickReply?: (replyText: string) => void;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [addingToCart, setAddingToCart] = useState(false);

  const copyVoucher = async () => {
    if (!message.voucherCode) return;
    await navigator.clipboard.writeText(message.voucherCode);
    toast.success(`Đã sao chép mã ${message.voucherCode}`);
  };

  // Tự động thêm sản phẩm vào giỏ hàng và áp dụng voucher khi Buyer bấm Mua ngay
  const handleApplyVoucherAndBuyNow = async () => {
    if (!message.voucherCode) return;
    const prodId = message.productId || activeProductId;

    setAddingToCart(true);
    try {
      if (prodId) {
        // 1. Lấy thông tin sản phẩm và SKU mặc định
        const res = await productControllerFindById(prodId);
        const product = res.data;
        const targetSku = product.skus?.[0];

        if (targetSku) {
          // 2. Thêm SKU vào giỏ hàng trên server
          await cartControllerAddItem({
            skuId: targetSku.id,
            quantity: 1,
          });
          // 3. Làm mới cache giỏ hàng
          await queryClient.invalidateQueries({
            queryKey: getCartControllerGetCartQueryKey(),
          });
          toast.success('Đã thêm sản phẩm vào giỏ hàng và áp dụng mã voucher!');
        }
      }
    } catch (err) {
      console.error('Lỗi khi thêm sản phẩm vào giỏ hàng:', err);
    } finally {
      setAddingToCart(false);
      navigate(`/cart?voucher=${message.voucherCode}${prodId ? `&productId=${prodId}` : ''}`);
    }
  };

  return (
    <div className={clsx('flex flex-col', mine ? 'items-end' : 'items-start')}>
      <div
        className={clsx(
          'max-w-[85%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed shadow-sm sm:max-w-[75%]',
          message.voucherCode
            ? 'border border-emerald-300 bg-emerald-50/70 text-ink shadow-xs'
            : mine
            ? 'rounded-br-sm bg-accent text-white'
            : 'rounded-bl-sm bg-white text-ink border border-line',
        )}
      >
        {message.content && <p className="whitespace-pre-wrap break-words">{message.content}</p>}

        {message.imageUrl && (
          <img src={message.imageUrl} alt="Ảnh" className="mt-1 max-h-64 rounded-sm object-cover" />
        )}

        {/* Khối Thẻ Voucher Độc Quyền (kèm nút Mua ngay cho Buyer) */}
        {message.voucherCode && (
          <div className="mt-2.5 rounded-xl border border-emerald-300 bg-gradient-to-br from-white to-emerald-50/80 p-3 text-ink shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-emerald-100 pb-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                <Percent size={14} className="text-emerald-600" />
                Mã Giảm Giá Độc Quyền Chốt Deal
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                {isSeller ? 'Đã cấp cho khách' : 'Dành riêng cho bạn'}
              </span>
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="tnum rounded-md bg-emerald-100/80 px-2.5 py-1 text-sm font-extrabold tracking-wider text-emerald-950 border border-emerald-200">
                {message.voucherCode}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={copyVoucher}
                  className="flex items-center gap-1 rounded-md border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink-soft hover:bg-paper-emit transition-colors"
                  title="Sao chép mã"
                >
                  <Copy size={13} />
                  Sao chép
                </button>
                {/* CHỈ BUYER MỚI ĐƯỢC MUA HÀNG - SELLER KHÔNG ĐƯỢC MUA */}
                {!isSeller && (
                  <button
                    type="button"
                    disabled={addingToCart}
                    onClick={handleApplyVoucherAndBuyNow}
                    className="flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-95 transition-all disabled:opacity-50"
                  >
                    {addingToCart ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        Đang xử lý…
                      </>
                    ) : (
                      <>
                        <ShoppingBag size={13} />
                        Áp dụng & Mua ngay
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {message.productId && (
          <Link
            to={isSeller ? `/seller/products/${message.productId}/edit` : `/products/${message.productId}`}
            className={clsx(
              'mt-1.5 flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold transition-colors',
              mine
                ? 'border-white/50 hover:bg-white/10'
                : 'border-line text-accent hover:bg-accent-soft/50',
            )}
          >
            <ShoppingBag size={14} aria-hidden />
            <span>{isSeller ? `Quản lý sản phẩm #${message.productId}` : `Xem sản phẩm #${message.productId}`}</span>
            <ExternalLink size={12} className="ml-auto opacity-70" aria-hidden />
          </Link>
        )}

      </div>
      <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-ink-soft">
        <span>{timeLabel(message.createdAt)}</span>
        {mine && message.readAt && <span className="text-accent">Đã xem</span>}
      </div>
    </div>
  );
}

function SettingsCard({ conversation }: { conversation: ChatControllerFindAll200Item }) {
  const queryClient = useQueryClient();
  const [enabled, setEnabled] = useState(conversation.seller.autoReplyEnabled ?? false);
  const [message, setMessage] = useState(conversation.seller.autoReplyMessage ?? '');

  useEffect(() => {
    setEnabled(conversation.seller.autoReplyEnabled ?? false);
    setMessage(conversation.seller.autoReplyMessage ?? '');
  }, [conversation.id, conversation.seller.autoReplyEnabled, conversation.seller.autoReplyMessage]);

  const settingsMutation = useMutation({
    mutationFn: (body: { autoReplyEnabled?: boolean; autoReplyMessage?: string }) =>
      chatControllerUpdateSettings(body),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0] ?? '').startsWith('/chat') });
      toast.success(vars.autoReplyEnabled ? 'Đã bật tự động trả lời' : 'Đã tắt tự động trả lời');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    settingsMutation.mutate({ autoReplyEnabled: next });
  };

  const saveMessage = (e: FormEvent) => {
    e.preventDefault();
    settingsMutation.mutate({ autoReplyMessage: message });
  };

  return (
    <div className="rounded-lg border border-line bg-paper-emit/60 p-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink">Tự động trả lời</p>
          <p className="text-xs text-ink-soft">
            Gửi tin nhắn trả lời ngay khi khách nhắn tin
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={toggle}
          className={clsx(
            'relative h-6 w-11 shrink-0 rounded-full transition-colors',
            enabled ? 'bg-accent' : 'bg-line-strong',
          )}
        >
          <span
            className={clsx(
              'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all',
              enabled ? 'left-[22px]' : 'left-0.5',
            )}
          />
        </button>
      </div>
      {enabled && (
        <form onSubmit={saveMessage} className="mt-3 flex flex-col gap-2">
          <textarea
            className="input min-h-16 resize-y"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="VD: Cảm ơn bạn đã liên hệ, shop sẽ phản hồi sớm!"
            maxLength={500}
          />
          <Button
            type="submit"
            variant="soft"
            className="self-end"
            loading={settingsMutation.isPending}
          >
            Lưu nội dung
          </Button>
        </form>
      )}
    </div>
  );
}

export function ChatPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const activeId = params.get('conversationId') ? Number(params.get('conversationId')) : null;
  const sellerId = params.get('sellerId') ? Number(params.get('sellerId')) : null;
  const productId = params.get('productId') ? Number(params.get('productId')) : null;
  const isSellerView = user?.roleId === 2;

  // Đảm bảo Seller không bị lạc vào /chat (giao diện Buyer) mà luôn ở /seller/chat
  useEffect(() => {
    if (user?.roleId === 2 && !location.pathname.startsWith('/seller')) {
      navigate('/seller/chat' + location.search, { replace: true });
    }
  }, [user?.roleId, location.pathname, location.search, navigate]);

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
                      {active.product && (
                        <Link
                          to={isSellerView ? `/seller/products/${active.product.id}/edit` : `/products/${active.product.id}`}
                          className="block truncate text-xs text-accent hover:underline"
                        >
                          {isSellerView ? `📦 Quản lý: ${active.product.name}` : active.product.name}
                        </Link>
                      )}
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
                      mine={m.fromUserId === user?.id}
                      conversationId={activeId}
                      isSeller={isSellerView}
                      activeProductId={active?.productId ?? productId}
                      onQuickReply={(replyText) => {
                        setText(replyText);
                      }}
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
