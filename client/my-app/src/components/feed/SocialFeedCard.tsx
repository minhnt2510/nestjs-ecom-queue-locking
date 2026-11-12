import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { socialFeedApi } from '../../api/social-feed';
import {
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  ShoppingBag,
  Volume2,
  VolumeX,
  Play,
  Pause,
  CheckCircle2,
  Clock,
  Music,
  Star,
  Ticket,
  Copy,
  Check,
  X,
  ZoomIn,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';
import type { SocialFeedItem, FeedComment } from '../../types/social-feed-extended';
import { formatVND } from '../../lib/format';
import { useCart } from '../../lib/useCart';
import { useAuth } from '../../auth/AuthContext';
import { FeedCommentDrawer } from './FeedCommentDrawer';

/* ── Lightbox Modal ── */
interface LightboxProps {
  items: { type: 'image' | 'video'; src: string; poster?: string }[];
  startIndex: number;
  onClose: () => void;
}
function Lightbox({ items, startIndex, onClose }: LightboxProps) {
  const [idx, setIdx] = useState(startIndex);
  const videoRef = useRef<HTMLVideoElement>(null);
  const current = items[idx];

  const count = items.length;
  const prev = useCallback(() => setIdx((i) => (i - 1 + count) % count), [count]);
  const next = useCallback(() => setIdx((i) => (i + 1) % count), [count]);

  // Keyboard nav
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose, prev, next]);

  // Auto-play video when switching
  useEffect(() => {
    if (current.type === 'video' && videoRef.current) {
      videoRef.current.load();
      videoRef.current.play().catch(() => {});
    }
  }, [idx, current.type]);

  return (
    <div
      className="fixed inset-0 z-[9999] bg-black/92 flex items-center justify-center"
      onClick={onClose}
    >
      {/* Close */}
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 z-10 text-white/80 hover:text-white bg-black/40 rounded-full p-1.5 cursor-pointer"
        aria-label="Đóng"
      >
        <X size={22} />
      </button>

      {/* Prev */}
      {items.length > 1 && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); prev(); }}
          className="absolute left-3 z-10 text-white/80 hover:text-white bg-black/40 rounded-full p-1.5 cursor-pointer"
        >
          <ChevronLeft size={26} />
        </button>
      )}

      {/* Media */}
      <div
        className="max-w-[90vw] max-h-[90vh] flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {current.type === 'image' ? (
          <img
            src={current.src}
            alt="Lightbox"
            className="max-w-[90vw] max-h-[90vh] object-contain rounded-sm shadow-2xl"
            draggable={false}
          />
        ) : (
          <video
            ref={videoRef}
            src={current.src}
            poster={current.poster}
            controls
            autoPlay
            className="max-w-[90vw] max-h-[90vh] rounded-sm shadow-2xl"
            style={{ maxWidth: '90vw', maxHeight: '90vh' }}
          />
        )}
      </div>

      {/* Next */}
      {items.length > 1 && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); next(); }}
          className="absolute right-3 z-10 text-white/80 hover:text-white bg-black/40 rounded-full p-1.5 cursor-pointer"
        >
          <ChevronRight size={26} />
        </button>
      )}

      {/* Dots */}
      {items.length > 1 && (
        <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-1.5">
          {items.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={(e) => { e.stopPropagation(); setIdx(i); }}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${i === idx ? 'w-5 bg-white' : 'w-1.5 bg-white/50'}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface SocialFeedCardProps {
  item: SocialFeedItem;
  onTagClick?: (tag: string) => void;
}

export function SocialFeedCard({ item, onTagClick }: SocialFeedCardProps) {
  const { addItem } = useCart();
  const navigate = useNavigate();
  const { status } = useAuth();
  const isGuest = status === 'guest';

  const [likes, setLikes] = useState(item.likesCount);
  const [hasLiked, setHasLiked] = useState(item.hasLiked || false);
  const [hasSaved, setHasSaved] = useState(item.hasSaved || false);
  const [saves, setSaves] = useState(item.savesCount);
  const [isFollowing, setIsFollowing] = useState(item.author.isFollowing || false);
  const [comments, setComments] = useState<FeedComment[]>(item.comments);
  const [commentsCount, setCommentsCount] = useState(item.commentsCount);

  // Modals
  const [isCommentDrawerOpen, setIsCommentDrawerOpen] = useState(false);

  // Lightbox
  const [lightboxItems, setLightboxItems] = useState<{ type: 'image' | 'video'; src: string; poster?: string }[]>([]);
  const [lightboxIdx, setLightboxIdx] = useState(0);
  const openLightbox = useCallback((items: typeof lightboxItems, idx = 0) => {
    setLightboxItems(items);
    setLightboxIdx(idx);
  }, []);
  const closeLightbox = useCallback(() => setLightboxItems([]), []);

  // Video state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [liveIsMuted, setLiveIsMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const liveVideoRef = useRef<HTMLVideoElement>(null);

  // Voucher claim state
  const [isVoucherClaimed, setIsVoucherClaimed] = useState(item.voucherData?.isClaimed || false);

  // Carousel index for brand / review photos
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);

  // Helper: redirect to login if guest
  const requireAuth = useCallback((action: () => void) => {
    if (isGuest) {
      toast.info('Vui lòng đăng nhập để thực hiện thao tác này');
      navigate('/login', { state: { from: '/feed' } });
      return;
    }
    action();
  }, [isGuest, navigate]);

  // Like action — bài thật gọi API (mỗi người một lượt, GĐ7.5); bài mẫu chỉ đổi trên giao diện.
  const handleToggleLike = async () => {
    if (isGuest) {
      toast.info('Đăng nhập để thả tim bài viết');
      navigate('/login', { state: { from: '/feed' } });
      return;
    }
    if (item.backendPostId) {
      try {
        const res = await socialFeedApi.likePost(item.backendPostId);
        setLikes(res.likesCount);
        setHasLiked(res.liked);
      } catch (err) {
        const errStatus = (err as { response?: { status?: number } })?.response?.status;
        toast.error(errStatus === 401 ? 'Đăng nhập để thích bài viết' : 'Không thích được bài viết, thử lại sau');
      }
      return;
    }
    if (hasLiked) {
      setLikes((prev) => prev - 1);
      setHasLiked(false);
    } else {
      setLikes((prev) => prev + 1);
      setHasLiked(true);
      toast.success('Đã thả tim bài viết');
    }
  };

  // Save / Bookmark action
  const handleToggleSave = () => {
    if (isGuest) {
      toast.info('Đăng nhập để lưu bài viết');
      navigate('/login', { state: { from: '/feed' } });
      return;
    }
    if (hasSaved) {
      setSaves((prev) => prev - 1);
      setHasSaved(false);
      toast.info('Đã bỏ lưu bài viết');
    } else {
      setSaves((prev) => prev + 1);
      setHasSaved(true);
      toast.success('Đã lưu bài viết');
    }
  };

  // Share action
  const handleShare = () => {
    if (navigator.share) {
      navigator
        .share({
          title: item.author.shopName || item.author.name,
          text: item.content,
          url: window.location.href,
        })
        .catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success('Đã sao chép liên kết');
    }
  };

  // Follow action — bài thật theo dõi shop qua API
  const handleToggleFollow = async () => {
    if (isGuest) {
      toast.info('Đăng nhập để theo dõi gian hàng');
      navigate('/login', { state: { from: '/feed' } });
      return;
    }
    if (item.backendPostId) {
      try {
        const res = isFollowing ? await socialFeedApi.unfollow(item.author.id) : await socialFeedApi.follow(item.author.id);
        setIsFollowing(res.following);
      } catch (err) {
        const status = (err as { response?: { status?: number } })?.response?.status;
        toast.error(status === 401 ? 'Đăng nhập để theo dõi gian hàng' : 'Không cập nhật được theo dõi');
      }
      return;
    }
    setIsFollowing(!isFollowing);
    toast.success(
      isFollowing
        ? `Đã bỏ theo dõi ${item.author.shopName || item.author.name}`
        : `Đang theo dõi ${item.author.shopName || item.author.name}`,
    );
  };

  // Add to cart from pinned product
  const handleAddToCart = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (isGuest) {
      toast.info('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng');
      navigate('/login', { state: { from: '/feed' } });
      return;
    }
    if (!item.pinnedProduct) return;
    // Bài minh hoạ (seed) không gắn sản phẩm thật của sàn → dẫn thẳng sang trang chi tiết sản phẩm minh hoạ.
    if (!item.backendPostId) {
      navigate(productHref);
      return;
    }
    // Không biết SKU (bài thật chỉ gắn sản phẩm) → mở trang sản phẩm để chọn phân loại, giữ ref bài đăng (GĐ7.6).
    if (!item.pinnedProduct.skuId) {
      if (item.backendPostId) socialFeedApi.clickPost(item.backendPostId, item.pinnedProduct.id);
      navigate(productHref);
      return;
    }
    addItem({ skuId: item.pinnedProduct.skuId, quantity: 1, refPostId: item.backendPostId });
  };

  // Luôn trỏ đến trang chi tiết sản phẩm nếu có pinnedProduct, bất kể bài seed hay bài thật.
  const productHref = item.pinnedProduct
    ? `/products/${item.pinnedProduct.id}${item.backendPostId ? `?ref=post:${item.backendPostId}` : ''}`
    : '#';
  const trackClick = () => {
    if (item.backendPostId && item.pinnedProduct) socialFeedApi.clickPost(item.backendPostId, item.pinnedProduct.id);
  };

  // Claim voucher action (đồng bộ nút Lưu mã)
  const handleClaimVoucher = () => {
    if (!item.voucherData) return;
    setIsVoucherClaimed(true);
    navigator.clipboard?.writeText(item.voucherData.code);
    toast.success(`Đã lưu mã [${item.voucherData.code}] vào ví`);
  };

  // Toggle video play
  const handleToggleVideo = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play();
      setIsPlaying(true);
    }
  };

  // Add comment from drawer
  const handleAddComment = (text: string) => {
    const newComment: FeedComment = {
      id: `new-${Date.now()}`,
      userName: 'Bạn',
      userAvatar: '/uploads/feed/koc_reviews/rev_img_01.jpg',
      content: text,
      createdAt: 'Vừa xong',
      likesCount: 0,
      isVerifiedBuyer: false,
    };
    setComments((prev) => [newComment, ...prev]);
    setCommentsCount((prev) => prev + 1);
  };

  return (
    <>
      <article className="rounded-sm border border-line bg-white p-4 sm:p-5 transition-colors hover:border-line-strong space-y-3.5">
        {/* ── Top Header: Tối giản, thanh lịch ── */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to={item.backendPostId ? `/shop/${item.author.id}` : '/shops'} className="relative shrink-0 block">
              <img
                src={item.author.avatar}
                alt={item.author.name}
                className="h-10 w-10 rounded-full object-cover border border-line bg-paper-emit"
              />
              {item.type === 'LIVESTREAM' && (
                <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-accent ring-2 ring-white">
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                </span>
              )}
            </Link>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <Link
                  to={item.backendPostId ? `/shop/${item.author.id}` : '/shops'}
                  className="font-bold text-sm text-ink hover:text-accent truncate transition-colors"
                >
                  {item.author.shopName || item.author.name}
                </Link>

                {item.author.isMall && (
                  <span className="rounded-xs bg-accent px-1.5 py-0.2 text-[9px] font-bold text-white uppercase tracking-wider">
                    Mall
                  </span>
                )}

                {!item.backendPostId && (
                  <span className="rounded-xs border border-line px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-ink-soft">
                    Minh hoạ
                  </span>
                )}
                {item.author.badgeText && !item.author.isMall && (
                  <span className="rounded-xs bg-paper-emit border border-line px-1.5 py-0.2 text-[10px] font-semibold text-ink-soft">
                    {item.author.badgeText}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 text-[11px] text-ink-soft mt-0.5">
                {item.author.handle && (
                  <span>{item.author.handle}</span>
                )}
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Clock size={11} />
                  {item.createdAt}
                </span>
                {item.author.location && (
                  <>
                    <span className="hidden sm:inline">•</span>
                    <span className="hidden sm:inline">{item.author.location}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Follow Button: Đồng nhất style */}
          <button
            type="button"
            onClick={handleToggleFollow}
            className={`shrink-0 rounded-xs px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              isFollowing
                ? 'bg-paper-emit text-ink-soft hover:bg-line/40 border border-line'
                : 'bg-accent text-white hover:bg-accent-strong'
            }`}
          >
            {isFollowing ? 'Đang theo dõi' : '+ Theo dõi'}
          </button>
        </div>

        {/* ── Content Text & Hashtags ── */}
        <div className="text-ink text-sm leading-relaxed space-y-2">
          <p className="whitespace-pre-line text-ink/90">{item.content}</p>

          {item.hashtags && item.hashtags.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap pt-0.5">
              {item.hashtags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onTagClick?.(tag)}
                  className="text-xs font-medium text-accent hover:underline cursor-pointer"
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── 1. WORKSHOP VIDEO / REEL PRESENTATION ── */}
        {item.type === 'LIVESTREAM' && (
          <div className="rounded-sm overflow-hidden border border-line bg-black relative group">
            <div className="relative aspect-[16/9] w-full overflow-hidden">
              <video
                ref={liveVideoRef}
                src={item.liveData?.streamUrl || '/uploads/videos/silk_dress_review.mp4'}
                autoPlay
                loop
                muted={liveIsMuted}
                playsInline
                className="w-full h-full object-cover cursor-pointer"
                onClick={() =>
                  openLightbox([
                    {
                      type: 'video',
                      src: item.liveData?.streamUrl || '/uploads/videos/silk_dress_review.mp4',
                    },
                  ])
                }
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20 pointer-events-none" />

              {/* Tag định danh video xưởng thủ công */}
              <div className="absolute top-3 left-3 flex items-center gap-2">
                <span className="flex items-center gap-1.5 rounded-xs bg-ink/80 border border-white/20 px-2 py-0.5 text-[10px] font-bold text-white tracking-wider">
                  <Play size={10} className="fill-white" />
                  <span>PHÓNG SỰ XƯỞNG THỦ CÔNG</span>
                </span>
              </div>

              {/* Mute button for LIVESTREAM */}
              <button
                type="button"
                onClick={() => setLiveIsMuted((m) => !m)}
                className="absolute top-3 right-3 h-7 w-7 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors cursor-pointer z-10"
                aria-label="Âm thanh"
              >
                {liveIsMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
              </button>

              {/* Expand icon */}
              <button
                type="button"
                onClick={() =>
                  openLightbox([
                    {
                      type: 'video',
                      src: item.liveData?.streamUrl || '/uploads/videos/silk_dress_review.mp4',
                    },
                  ])
                }
                className="absolute bottom-3 right-3 h-7 w-7 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors cursor-pointer z-10"
                aria-label="Mở rộng"
              >
                <ZoomIn size={13} />
              </button>
            </div>
          </div>
        )}

        {/* ── 2. SHORT VIDEO (TIKTOK SHOP) PRESENTATION ── */}
        {item.type === 'SHORT_VIDEO' && item.videoData && (
          <div className="rounded-lg overflow-hidden border border-line bg-neutral-900 relative max-w-[390px] mx-auto shadow-md">
            <div className="bg-paper-emit border-b border-line px-3.5 py-2 flex items-center gap-2 text-xs text-ink-soft">
              <Music size={12} className="text-accent shrink-0" />
              <span className="truncate font-medium">{item.videoData.soundTitle}</span>
            </div>

            <div className="relative w-full overflow-hidden flex items-center justify-center bg-black" style={{ aspectRatio: '9/16', maxHeight: '580px' }}>
              <video
                ref={videoRef}
                src={item.videoData.videoUrl}
                poster={item.videoData.posterUrl}
                loop
                muted={isMuted}
                playsInline
                className="w-full h-full object-contain"
                onClick={handleToggleVideo}
              />

              <button
                type="button"
                onClick={handleToggleVideo}
                className={`absolute inset-0 m-auto h-12 w-12 rounded-full bg-black/50 text-white flex items-center justify-center transition-opacity cursor-pointer ${
                  isPlaying ? 'opacity-0 hover:opacity-100' : 'opacity-100'
                }`}
                aria-label={isPlaying ? 'Tạm dừng' : 'Phát'}
              >
                {isPlaying ? <Pause size={20} /> : <Play size={20} className="ml-0.5" />}
              </button>

              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                className="absolute top-3 right-3 h-7 w-7 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors cursor-pointer"
                aria-label="Âm thanh"
              >
                {isMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
              </button>

              {/* Open fullscreen */}
              <button
                type="button"
                onClick={() =>
                  openLightbox([{ type: 'video', src: item.videoData!.videoUrl, poster: item.videoData!.posterUrl }])
                }
                className="absolute bottom-3 right-3 h-7 w-7 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors cursor-pointer"
                aria-label="Xem toàn màn hình"
              >
                <ZoomIn size={13} />
              </button>

              {/* Floating Yellow Cart Pin: Tối giản, chuẩn màu accent & typography */}
              {item.pinnedProduct && (
                <div
                  className="absolute bottom-3 left-3 right-14 bg-white border border-line rounded-sm p-2.5 flex items-center justify-between gap-3 shadow-sm hover:border-line-strong transition-colors"
                >
                  <Link
                    to={productHref}
                    onClick={trackClick}
                    className="flex items-center gap-2.5 min-w-0 flex-1 hover:opacity-90 transition-opacity"
                  >
                    <img
                      src={item.pinnedProduct.image}
                      alt={item.pinnedProduct.name}
                      className="h-11 w-11 rounded-xs object-cover border border-line shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold text-accent uppercase tracking-wider">
                          Ghim trong video
                        </span>
                        {item.pinnedProduct.discountPercent && (
                          <span className="rounded-xs bg-accent-soft px-1.5 py-0.2 text-[10px] font-bold text-accent">
                            -{item.pinnedProduct.discountPercent}%
                          </span>
                        )}
                      </div>
                      <h4 className="text-xs font-semibold text-ink truncate mt-0.5 hover:text-accent transition-colors">
                        {item.pinnedProduct.name}
                      </h4>
                      {/* Typography Giá đồng bộ 100% với ProductDetailPage */}
                      <p className="tnum text-xs font-bold text-accent mt-0.5">
                        {formatVND(item.pinnedProduct.price)}
                      </p>
                    </div>
                  </Link>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAddToCart(e);
                    }}
                    className="shrink-0 bg-accent hover:bg-accent-strong text-white font-semibold text-xs px-3 py-1.5 rounded-xs transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <ShoppingBag size={12} />
                    <span>Thêm giỏ</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── 3. KOC REVIEW PRESENTATION ── */}
        {item.type === 'KOC_REVIEW' && item.reviewData && (
          <div className="space-y-3">
            <div className="rounded-sm bg-paper-emit/50 border border-line p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-0.5 text-gold">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      size={13}
                      className={i < item.reviewData!.rating ? 'fill-gold text-gold' : 'text-line-strong'}
                    />
                  ))}
                </div>
                <span className="text-xs font-bold text-ink">
                  {item.reviewData.rating}.0 / 5.0
                </span>
                <span className="text-xs text-ink-soft">· Đánh giá trải nghiệm thực tế</span>
              </div>

              {item.reviewData.verifiedOrder && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-soft shrink-0">
                  <CheckCircle2 size={12} className="text-accent" />
                  <span>Đơn mua xác thực</span>
                </span>
              )}
            </div>

            {/* Unboxing Photos */}
            {item.reviewData.photos && item.reviewData.photos.length > 0 && (
              <div
                className={`grid gap-2.5 ${
                  item.reviewData.photos.length === 1
                    ? 'grid-cols-1'
                    : item.reviewData.photos.length === 2
                    ? 'grid-cols-2'
                    : 'grid-cols-3'
                }`}
              >
                {item.reviewData.photos.map((photo, idx) => (
                  <div
                    key={idx}
                    className="relative rounded-sm overflow-hidden border border-line bg-paper-emit cursor-pointer group shadow-2xs"
                    style={{
                      aspectRatio:
                        item.reviewData!.photos!.length === 2
                          ? '3 / 4'
                          : item.reviewData!.photos!.length === 1
                          ? '16 / 10'
                          : '1 / 1',
                    }}
                    onClick={() =>
                      openLightbox(
                        item.reviewData!.photos!.map((p) => ({ type: 'image' as const, src: p })),
                        idx,
                      )
                    }
                  >
                    <img
                      src={photo}
                      alt={`Review photo ${idx + 1}`}
                      className="h-full w-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors flex items-center justify-center">
                      <ZoomIn size={20} className="text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-md" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {item.reviewData.fitFeedback && (
              <div className="rounded-sm bg-paper-emit/40 border-l-2 border-accent p-2.5 text-xs text-ink-soft italic">
                "{item.reviewData.fitFeedback}"
              </div>
            )}
          </div>
        )}

        {/* ── 4. VOUCHER DROP PRESENTATION: Sạch sẽ, nút đồng nhất ── */}
        {item.type === 'VOUCHER_DROP' && item.voucherData && (
          <div className="rounded-sm border border-line bg-paper-emit/40 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xs bg-accent text-white shrink-0">
                  <Ticket size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-xs bg-accent/10 text-accent px-1.5 py-0.2 text-[10px] font-bold uppercase tracking-wider">
                      {item.voucherData.badgeType} VOUCHER
                    </span>
                    <span className="text-[11px] text-ink-soft">{item.voucherData.expiresAt}</span>
                  </div>
                  <h4 className="font-bold text-sm text-ink mt-0.5">
                    {item.voucherData.discountTitle}
                  </h4>
                  <p className="text-xs text-ink-soft mt-0.5">
                    {item.voucherData.minSpend} · Mã:{' '}
                    <span className="font-mono font-bold text-ink">
                      {item.voucherData.code}
                    </span>
                  </p>
                </div>
              </div>

              {/* Nút Lưu Mã: Chuẩn hóa 100% */}
              <button
                type="button"
                onClick={handleClaimVoucher}
                disabled={isVoucherClaimed}
                className={`shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xs text-xs font-semibold transition-colors cursor-pointer ${
                  isVoucherClaimed
                    ? 'bg-paper-emit text-ink-soft border border-line cursor-default'
                    : 'bg-accent hover:bg-accent-strong text-white'
                }`}
              >
                {isVoucherClaimed ? (
                  <>
                    <Check size={13} className="text-accent" />
                    <span>Đã lưu vào ví</span>
                  </>
                ) : (
                  <>
                    <Copy size={12} />
                    <span>Lưu mã</span>
                  </>
                )}
              </button>
            </div>

            {/* Tiến độ lưu gọn gàng */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-ink-soft">
                <span>Đã lưu {item.voucherData.claimedPercent}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-line overflow-hidden">
                <div
                  className="h-full bg-accent rounded-full"
                  style={{ width: `${item.voucherData.claimedPercent}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* ── 5. BRAND POST CAROUSEL ── */}
        {item.type === 'BRAND_POST' && item.brandData && (
          <div className="space-y-2">
            {item.brandData.carouselImages && item.brandData.carouselImages.length > 0 && (
              <div
                className="relative rounded-sm overflow-hidden border border-line bg-paper-emit cursor-pointer group"
                style={{ aspectRatio: '16/9' }}
                onClick={() =>
                  openLightbox(
                    item.brandData!.carouselImages!.map((src) => ({ type: 'image' as const, src })),
                    activePhotoIdx,
                  )
                }
              >
                <img
                  src={item.brandData.carouselImages[activePhotoIdx]}
                  alt={`Lookbook photo ${activePhotoIdx + 1}`}
                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors pointer-events-none" />
                <div
                  className="absolute bottom-2 left-0 right-0 flex items-center justify-center gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  {item.brandData.carouselImages.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setActivePhotoIdx(i)}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        activePhotoIdx === i ? 'w-5 bg-accent' : 'w-1.5 bg-white/70'
                      }`}
                      aria-label={`Ảnh ${i + 1}`}
                    />
                  ))}
                </div>
                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <span className="bg-black/60 rounded-full p-1 text-white flex items-center justify-center">
                    <ZoomIn size={14} />
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── PINNED PRODUCT CARD (For Live, Review, Brand): Typography chuẩn 100% ── */}
        {item.type !== 'SHORT_VIDEO' && item.pinnedProduct && (
          <div className="rounded-sm border border-line bg-paper-emit/30 p-3 flex items-center justify-between gap-3 hover:border-line-strong transition-colors">
            <Link
              to={productHref}
                    onClick={trackClick}
              className="flex items-center gap-3 min-w-0 flex-1"
            >
              <img
                src={item.pinnedProduct.image}
                alt={item.pinnedProduct.name}
                className="h-13 w-13 rounded-xs object-cover border border-line bg-white shrink-0"
              />
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-accent uppercase tracking-wider block">
                  Sản phẩm trong bài
                </span>
                <h4 className="font-semibold text-xs text-ink truncate mt-0.5">
                  {item.pinnedProduct.name}
                </h4>
                {/* Đồng bộ giá 100% với ProductDetailPage: tnum font-bold text-accent */}
                <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
                  <span className="tnum text-sm font-bold text-accent">
                    {formatVND(item.pinnedProduct.price)}
                  </span>
                  {item.pinnedProduct.originalPrice && (
                    <span className="tnum text-xs text-ink-soft line-through">
                      {formatVND(item.pinnedProduct.originalPrice)}
                    </span>
                  )}
                  {item.pinnedProduct.discountPercent && (
                    <span className="rounded-xs bg-accent-soft px-1.5 py-0.2 text-[10px] font-bold text-accent">
                      -{item.pinnedProduct.discountPercent}%
                    </span>
                  )}
                </div>
              </div>
            </Link>

            <button
              type="button"
              onClick={handleAddToCart}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-xs bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-strong transition-colors cursor-pointer"
            >
              <ShoppingBag size={12} />
              <span className="hidden sm:inline">Thêm giỏ</span>
            </button>
          </div>
        )}

        {/* ── FOOTER ACTIONS: Tối giản, gọn gàng ── */}
        <div className="flex items-center justify-between pt-2 border-t border-line/40 text-xs text-ink-soft">
          <div className="flex items-center gap-4 sm:gap-6">
            <button
              type="button"
              onClick={handleToggleLike}
              className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                hasLiked ? 'text-accent font-bold' : 'hover:text-accent'
              }`}
              title="Thả tim"
            >
              <Heart
                size={15}
                className={hasLiked ? 'fill-accent text-accent' : ''}
              />
              <span>{likes.toLocaleString('vi-VN')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isGuest) {
                  toast.info('Đăng nhập để bình luận bài viết');
                  navigate('/login', { state: { from: '/feed' } });
                  return;
                }
                setIsCommentDrawerOpen(true);
              }}
              className="inline-flex items-center gap-1.5 hover:text-accent transition-colors cursor-pointer"
              title="Bình luận"
            >
              <MessageCircle size={15} />
              <span>{commentsCount.toLocaleString('vi-VN')}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleSave}
              className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                hasSaved ? 'text-accent font-bold' : 'hover:text-accent'
              }`}
              title="Lưu"
            >
              <Bookmark
                size={15}
                className={hasSaved ? 'fill-accent text-accent' : ''}
              />
              <span>{saves.toLocaleString('vi-VN')}</span>
            </button>
          </div>

          <div className="flex items-center gap-3">

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1 hover:text-ink transition-colors cursor-pointer"
              title="Chia sẻ"
            >
              <Share2 size={14} />
              <span className="hidden sm:inline">Chia sẻ</span>
            </button>
          </div>
        </div>
      </article>

      <FeedCommentDrawer
        isOpen={isCommentDrawerOpen}
        onClose={() => setIsCommentDrawerOpen(false)}
        comments={comments}
        totalCount={commentsCount}
        postAuthorName={item.author.shopName || item.author.name}
        onAddComment={handleAddComment}
      />

      {/* Lightbox */}
      {lightboxItems.length > 0 && (
        <Lightbox items={lightboxItems} startIndex={lightboxIdx} onClose={closeLightbox} />
      )}

    </>
  );
}
