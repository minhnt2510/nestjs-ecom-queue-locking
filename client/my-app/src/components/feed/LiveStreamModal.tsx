import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Heart,
  ShoppingBag,
  Send,
  Users,
  Flame,
  Volume2,
  VolumeX,
  Share2,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import type { SocialFeedItem, LiveChatMessage } from '../../types/social-feed-extended';
import { useCart } from '../../lib/useCart';
import { formatVND } from '../../lib/format';
import { toast } from 'sonner';

interface LiveStreamModalProps {
  isOpen: boolean;
  onClose: () => void;
  feedItem: SocialFeedItem;
}

interface FloatingHeart {
  id: number;
  x: number;
  color: string;
}

const HEART_COLORS = ['#ef4444', '#ec4899', '#f43f5e', '#fb7185', '#e11d48'];

export function LiveStreamModal({ isOpen, onClose, feedItem }: LiveStreamModalProps) {
  const { addItem } = useCart();
  const [isMuted, setIsMuted] = useState(true);
  const [chatMessages, setChatMessages] = useState<LiveChatMessage[]>(
    feedItem.liveData?.liveChatMessages || [],
  );
  const [inputMessage, setInputMessage] = useState('');
  const [viewerCount, setViewerCount] = useState(feedItem.liveData?.viewersCount || 1850);
  const [floatingHearts, setFloatingHearts] = useState<FloatingHeart[]>([]);
  const [isFollowing, setIsFollowing] = useState(feedItem.author.isFollowing || false);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Auto scroll chat
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages]);

  // Simulate incoming live viewers & messages
  useEffect(() => {
    if (!isOpen) return;

    const interval = setInterval(() => {
      // Randomly adjust viewers
      setViewerCount((v) => v + Math.floor(Math.random() * 7) - 3);

      // Randomly spawn floating heart
      if (Math.random() > 0.4) {
        addFloatingHeart();
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [isOpen]);

  if (!isOpen) return null;

  const addFloatingHeart = () => {
    const id = Date.now() + Math.random();
    const x = Math.floor(Math.random() * 40) - 20; // -20px to +20px
    const color = HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)];
    setFloatingHearts((prev) => [...prev.slice(-15), { id, x, color }]);
    setTimeout(() => {
      setFloatingHearts((prev) => prev.filter((h) => h.id !== id));
    }, 2500);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;
    const newMsg: LiveChatMessage = {
      id: String(Date.now()),
      user: 'Bạn',
      message: inputMessage.trim(),
      badge: 'Người Mua',
    };
    setChatMessages((prev) => [...prev, newMsg]);
    setInputMessage('');
    addFloatingHeart();
  };

  const handleAddToCart = async () => {
    if (!feedItem.pinnedProduct) return;
    // Phiên live/sản phẩm minh hoạ không có SKU thật trên sàn → không thêm vào giỏ.
    if (!feedItem.backendPostId || !feedItem.pinnedProduct.skuId) {
      toast.info('Phiên live minh hoạ — sản phẩm chưa mở bán trên sàn');
      return;
    }
    setIsAddingToCart(true);
    try {
      await addItem({
        skuId: feedItem.pinnedProduct.skuId,
        quantity: 1,
        refPostId: feedItem.backendPostId,
      });
    } finally {
      setIsAddingToCart(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-0 sm:p-4">
      {/* Container (TikTok/Shopee Live vertical player container) */}
      <div className="relative w-full max-w-md h-full sm:h-[90vh] sm:rounded-2xl overflow-hidden bg-black flex flex-col shadow-2xl border border-white/10">
        {/* Background Live Video */}
        <div className="absolute inset-0 z-0">
          <video
            ref={videoRef}
            src={feedItem.liveData?.streamUrl || 'https://assets.mixkit.co/videos/preview/mixkit-fashion-model-in-a-red-dress-9807-large.mp4'}
            autoPlay
            loop
            muted={isMuted}
            playsInline
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/80" />
        </div>

        {/* Floating Heart Animations */}
        <div className="absolute right-4 bottom-28 z-20 pointer-events-none w-16 h-64 overflow-hidden">
          {floatingHearts.map((heart) => (
            <div
              key={heart.id}
              className="absolute bottom-0 right-4 animate-float-heart"
              style={{
                transform: `translateX(${heart.x}px)`,
                color: heart.color,
              }}
            >
              <Heart size={24} fill="currentColor" />
            </div>
          ))}
        </div>

        {/* ── Top Bar: Host Profile & Viewer Counter ── */}
        <div className="relative z-10 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 bg-black/40 backdrop-blur-md rounded-full pl-1.5 pr-3 py-1 border border-white/15">
            <img
              src={feedItem.author.avatar}
              alt={feedItem.author.name}
              className="w-8 h-8 rounded-full object-cover border border-accent"
            />
            <div className="min-w-0 pr-1">
              <div className="flex items-center gap-1">
                <span className="text-xs font-bold text-white truncate max-w-[100px]">
                  {feedItem.author.shopName || feedItem.author.name}
                </span>
                {feedItem.author.isVerified && (
                  <CheckCircle2 size={11} className="text-amber-400 shrink-0" />
                )}
              </div>
              <span className="text-[10px] text-white/70 block">
                {feedItem.author.followersCount?.toLocaleString('vi-VN')} theo dõi
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsFollowing(!isFollowing);
                toast.success(isFollowing ? 'Đã bỏ theo dõi' : 'Đã theo dõi gian hàng');
              }}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase transition-colors cursor-pointer shrink-0 ${
                isFollowing
                  ? 'bg-white/20 text-white'
                  : 'bg-accent text-white shadow-xs hover:bg-accent-strong'
              }`}
            >
              {isFollowing ? 'Đang Follow' : '+ Follow'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Live Pill with Pulsing Dot */}
            <div className="flex items-center gap-1.5 bg-rose-600/90 text-white px-2.5 py-1 rounded-full text-[11px] font-bold shadow-xs">
              <span className="h-2 w-2 rounded-full bg-white animate-ping" />
              <Users size={12} />
              <span>{viewerCount.toLocaleString('vi-VN')}</span>
            </div>

            {/* Mute toggle */}
            <button
              type="button"
              onClick={() => setIsMuted(!isMuted)}
              className="w-8 h-8 rounded-full bg-black/40 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/60 transition-colors cursor-pointer border border-white/15"
              aria-label="Bật/Tắt âm thanh"
            >
              {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>

            {/* Close modal */}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-black/40 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/60 transition-colors cursor-pointer border border-white/15"
              aria-label="Đóng"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* ── Mid Area: Tap to Like Trigger ── */}
        <div
          className="flex-1 relative z-10 cursor-pointer"
          onClick={addFloatingHeart}
          title="Nhấn đúp hoặc chạm để thả tim cho Live"
        />

        {/* ── Bottom Section: Realtime Chat & Pinned Product ── */}
        <div className="relative z-10 p-4 space-y-3">
          {/* Running Live Chat Messages */}
          <div
            ref={chatScrollRef}
            className="max-h-36 overflow-y-auto space-y-1.5 scrollbar-none pr-1"
          >
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className="bg-black/50 backdrop-blur-md rounded-lg px-2.5 py-1 inline-flex items-center gap-2 max-w-[85%] text-xs border border-white/10"
              >
                {msg.badge && (
                  <span className="bg-amber-400 text-stone-900 text-[9px] font-extrabold px-1 rounded-xs uppercase">
                    {msg.badge}
                  </span>
                )}
                <span className="font-bold text-amber-300 shrink-0">
                  {msg.user}:
                </span>
                <span className="text-white/90 truncate">{msg.message}</span>
              </div>
            ))}
          </div>

          {/* Pinned Deal of the Stream (Yellow Cart Card) */}
          {feedItem.pinnedProduct && (
            <div className="bg-white/95 backdrop-blur-md rounded-xl p-2.5 flex items-center justify-between gap-3 shadow-xl border border-amber-300">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative shrink-0">
                  <img
                    src={feedItem.pinnedProduct.image}
                    alt={feedItem.pinnedProduct.name}
                    className="w-12 h-12 rounded-lg object-cover border border-amber-400 shadow-xs"
                  />
                  <span className="absolute -top-1.5 -left-1.5 bg-rose-600 text-white text-[9px] font-extrabold px-1 rounded-full">
                    Mã 01
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="bg-amber-400/20 text-amber-800 text-[9px] font-extrabold px-1.5 py-0.2 rounded-xs">
                      🔥 GIÁ TRÊN LIVE
                    </span>
                  </div>
                  <h4 className="font-bold text-xs text-ink truncate mt-0.5">
                    {feedItem.pinnedProduct.name}
                  </h4>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-extrabold text-sm text-rose-600">
                      {formatVND(feedItem.pinnedProduct.price)}
                    </span>
                    {feedItem.pinnedProduct.originalPrice && (
                      <span className="text-[10px] text-ink-soft line-through">
                        {formatVND(feedItem.pinnedProduct.originalPrice)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddToCart}
                disabled={isAddingToCart}
                className="shrink-0 inline-flex items-center gap-1.5 bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-600 hover:to-rose-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg shadow-md transition-all cursor-pointer"
              >
                <ShoppingBag size={13} />
                <span>Chốt đơn</span>
              </button>
            </div>
          )}

          {/* Bottom Chat Bar & Floating Reaction Triggers */}
          <div className="flex items-center gap-2">
            <form onSubmit={handleSendChat} className="flex-1 flex items-center gap-2">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder="Chat tương tác với host..."
                className="w-full bg-black/60 backdrop-blur-md rounded-full px-3.5 py-2 text-xs text-white placeholder:text-white/50 border border-white/20 focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                disabled={!inputMessage.trim()}
                className="w-8 h-8 rounded-full bg-accent text-white flex items-center justify-center hover:bg-accent-strong disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Send size={13} />
              </button>
            </form>

            {/* Quick Heart Tap Button */}
            <button
              type="button"
              onClick={addFloatingHeart}
              className="w-9 h-9 rounded-full bg-rose-600/90 text-white flex items-center justify-center hover:scale-110 active:scale-95 transition-transform shadow-lg cursor-pointer shrink-0"
              title="Thả tim"
            >
              <Heart size={16} fill="currentColor" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
