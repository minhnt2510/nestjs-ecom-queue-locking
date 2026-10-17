import React, { useState, useRef, useEffect } from 'react';
import {
  Heart,
  MessageCircle,
  Share2,
  ShoppingBag,
  Volume2,
  VolumeX,
  Play,
  Pause,
  ChevronUp,
  ChevronDown,
  Sparkles,
  Store,
  X,
  Plus,
  Check,
  Tag,
  ShieldCheck,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../../auth/AuthContext';
import { formatVND } from '../../lib/format';
import { Button } from '../../components/ui/Button';

interface PinnedProduct {
  id: number;
  skuId: number;
  name: string;
  price: number;
  originalPrice?: number;
  discountPercent?: number;
  image: string;
  shopName: string;
  shopId: number;
  commissionRate: number; // e.g. 10%
}

interface ShortVideoItem {
  id: number;
  creatorId: number;
  creatorName: string;
  creatorAvatar: string;
  creatorBio: string;
  title: string;
  description: string;
  videoUrl: string;
  posterUrl: string;
  hashtags: string[];
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  pinnedProducts: PinnedProduct[];
  isAffiliate: boolean;
}

const VIDEOS: ShortVideoItem[] = [
  {
    id: 101,
    creatorId: 15,
    creatorName: 'Mai Anh Stylist',
    creatorAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&q=80',
    creatorBio: 'Nhà thiết kế thời trang & Giám tuyển trang phục lụa Việt Nam',
    title: 'Quy trình dệt nhuộm lụa tơ tằm thủ công thượng hạng',
    description:
      'Ghé thăm xưởng may Bảo Lộc để tận mắt chiêm ngưỡng từng thước vải dệt satin silk chuẩn mực. Cùng mình phối chiếc đầm lụa dạ hội cho đêm tiệc nhé! #damlua #thoitrangthietke #luatotam',
    videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-fashion-model-in-a-red-dress-9807-large.mp4',
    posterUrl: 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?w=800&q=80',
    hashtags: ['damlua', 'thoitrangthietke', 'luatotam'],
    likesCount: 2450,
    commentsCount: 184,
    sharesCount: 78,
    isAffiliate: true,
    pinnedProducts: [
      {
        id: 1,
        skuId: 1,
        name: 'Đầm Lụa Dạ Hội Satin Silk Sang Trọng',
        price: 3880000,
        originalPrice: 4850000,
        discountPercent: 20,
        image: 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?w=800&q=80',
        shopName: 'Tiệm May Lụa An Nhiên',
        shopId: 1,
        commissionRate: 10,
      },
      {
        id: 2,
        skuId: 2,
        name: 'Áo Măng Tô Cashmere Dáng Dài Thu Đông',
        price: 8900000,
        image: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&q=80',
        shopName: 'Tiệm May Lụa An Nhiên',
        shopId: 1,
        commissionRate: 8,
      },
    ],
  },
  {
    id: 102,
    creatorId: 16,
    creatorName: 'Tuấn Hưng Leathercraft',
    creatorAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&q=80',
    creatorBio: 'Nghệ nhân đồ da thủ công · Bespoke Leather Specialist',
    title: '40 giờ khâu tay đôi giày Oxford Bespoke da Box Calf Pháp',
    description:
      'Từng mũi kim khâu Goodyear Welted tỉ mỉ giúp đôi giày có thể gắn bó với bạn 10 đến 20 năm. Da càng đi càng mềm và bóng tự nhiên. #doda #giayoxford #bespoke',
    videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-hands-working-with-leather-material-43093-large.mp4',
    posterUrl: 'https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?w=800&q=80',
    hashtags: ['doda', 'giayoxford', 'bespoke'],
    likesCount: 3120,
    commentsCount: 245,
    sharesCount: 112,
    isAffiliate: true,
    pinnedProducts: [
      {
        id: 4,
        skuId: 4,
        name: 'Giày Da Oxford Bespoke Da Bò Pháp Khâu Tay',
        price: 4200000,
        originalPrice: 5600000,
        discountPercent: 25,
        image: 'https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?w=800&q=80',
        shopName: 'Đồ Da Thủ Công Hồn Xưa',
        shopId: 2,
        commissionRate: 10,
      },
      {
        id: 5,
        skuId: 5,
        name: 'Túi Xách Duffle Da Bò Pull-up Cao Cấp',
        price: 7200000,
        image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80',
        shopName: 'Đồ Da Thủ Công Hồn Xưa',
        shopId: 2,
        commissionRate: 7,
      },
    ],
  },
  {
    id: 103,
    creatorId: 17,
    creatorName: 'Hoàng Bách Watches',
    creatorAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&q=80',
    creatorBio: 'Nhà sưu tầm cỗ máy thời gian & Phụ kiện cao cấp',
    title: 'Cận cảnh bộ máy Automatic Heritage Sapphire 28.800 vph',
    description:
      'Chiếc đồng hồ cơ khí phỏng theo thiết kế cổ điển những năm 1960. Mặt kính sapphire cong chống trầy hoàn hảo dưới ánh sáng tự nhiên. #donghoco #heritage #sangtrong',
    videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-close-up-of-a-clockwork-mechanism-42861-large.mp4',
    posterUrl: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=800&q=80',
    hashtags: ['donghoco', 'heritage', 'sangtrong'],
    likesCount: 1890,
    commentsCount: 96,
    sharesCount: 45,
    isAffiliate: true,
    pinnedProducts: [
      {
        id: 7,
        skuId: 7,
        name: 'Đồng Hồ Cơ Automatic Heritage Sapphire 41mm',
        price: 15725000,
        originalPrice: 18500000,
        discountPercent: 15,
        image: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=800&q=80',
        shopName: 'Trang Sức Bạc Tinh Khôi',
        shopId: 3,
        commissionRate: 10,
      },
    ],
  },
];

export function ShopVideoPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [likedMap, setLikedMap] = useState<Record<number, boolean>>({});
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const filteredVideos = selectedTag
    ? VIDEOS.filter((v) => v.hashtags.includes(selectedTag))
    : VIDEOS;

  const currentVideo = filteredVideos[currentIndex] || filteredVideos[0];

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      if (isPlaying) {
        videoRef.current.play().catch(() => {});
      }
    }
  }, [currentIndex, selectedTag]);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const handleNext = () => {
    if (currentIndex < filteredVideos.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setIsBagOpen(false);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      setIsBagOpen(false);
    }
  };

  const toggleLike = (videoId: number) => {
    setLikedMap((prev) => ({ ...prev, [videoId]: !prev[videoId] }));
  };

  // Video minh hoạ: sản phẩm gắn kèm không phải SKU thật của sàn → dẫn sang danh mục sản phẩm thật.
  const handleAddToCart = (_product: PinnedProduct, _buyNow = false) => {
    toast.info('Video minh hoạ — mời bạn xem sản phẩm thật của sàn');
    navigate('/products');
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    toast.success('Đã sao chép link video chia sẻ!');
  };

  return (
    <div className="relative min-h-[calc(100vh-64px)] bg-stone-950 flex flex-col items-center justify-center p-0 sm:py-6 overflow-hidden select-none">
      {/* Hashtag Quick Filter Header */}
      <div className="absolute top-2 sm:top-4 z-20 flex items-center gap-1.5 overflow-x-auto px-4 py-1.5 scrollbar-none max-w-lg bg-black/40 backdrop-blur-md rounded-full border border-white/10">
        <button
          type="button"
          onClick={() => {
            setSelectedTag(null);
            setCurrentIndex(0);
          }}
          className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
            selectedTag === null ? 'bg-accent text-white' : 'text-white/70 hover:text-white'
          }`}
        >
          Tất cả video
        </button>
        {['damlua', 'doda', 'giayoxford', 'donghoco', 'heritage'].map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => {
              setSelectedTag(tag === selectedTag ? null : tag);
              setCurrentIndex(0);
            }}
            className={`rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              selectedTag === tag
                ? 'bg-accent text-white font-bold'
                : 'text-white/70 hover:text-white hover:bg-white/10'
            }`}
          >
            #{tag}
          </button>
        ))}
      </div>

      {/* 9:16 Vertical Video Frame */}
      <div className="relative w-full max-w-[420px] aspect-[9/16] bg-black sm:rounded-2xl overflow-hidden shadow-2xl border border-white/10">
        {/* Main Video Element */}
        <video
          ref={videoRef}
          src={currentVideo.videoUrl}
          poster={currentVideo.posterUrl}
          loop
          muted={isMuted}
          playsInline
          autoPlay
          className="h-full w-full object-cover cursor-pointer"
          onClick={togglePlay}
        />

        {/* Play / Pause Overlay Icon */}
        {!isPlaying && (
          <div
            onClick={togglePlay}
            className="absolute inset-0 grid place-items-center bg-black/30 cursor-pointer z-10"
          >
            <div className="grid h-16 w-16 place-items-center rounded-full bg-black/60 text-white backdrop-blur-sm shadow-xl">
              <Play size={32} className="ml-1" />
            </div>
          </div>
        )}

        {/* Affiliate Disclosure Badge */}
        {currentVideo.isAffiliate && (
          <div className="absolute top-12 left-3 z-10 flex items-center gap-1 rounded-full bg-black/60 backdrop-blur-md px-2.5 py-1 text-[10px] font-semibold text-amber-300 border border-amber-400/30">
            <Sparkles size={11} className="text-amber-400" />
            <span>Liên kết tiếp thị (Affiliate)</span>
          </div>
        )}

        {/* Sound Toggle Button */}
        <button
          type="button"
          onClick={() => setIsMuted(!isMuted)}
          className="absolute top-12 right-3 z-10 grid h-8 w-8 place-items-center rounded-full bg-black/60 text-white backdrop-blur-md hover:bg-black/80 transition-colors"
        >
          {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        </button>

        {/* Right Interaction Sidebar */}
        <div className="absolute right-3 bottom-24 z-10 flex flex-col items-center gap-4 text-white">
          {/* Creator Avatar */}
          <div className="relative">
            <img
              src={currentVideo.creatorAvatar}
              alt={currentVideo.creatorName}
              className="h-10 w-10 rounded-full border-2 border-white object-cover shadow-lg"
            />
            <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 grid h-4 w-4 place-items-center rounded-full bg-accent text-white text-[10px]">
              <Plus size={10} />
            </div>
          </div>

          {/* Heart / Like */}
          <button
            type="button"
            onClick={() => toggleLike(currentVideo.id)}
            className="flex flex-col items-center gap-1 group cursor-pointer"
          >
            <div
              className={`grid h-11 w-11 place-items-center rounded-full backdrop-blur-md transition-transform group-hover:scale-110 ${
                likedMap[currentVideo.id] ? 'bg-rose-600 text-white' : 'bg-black/50 text-white'
              }`}
            >
              <Heart
                size={22}
                className={likedMap[currentVideo.id] ? 'fill-white stroke-none' : ''}
              />
            </div>
            <span className="text-[11px] font-bold drop-shadow-sm">
              {currentVideo.likesCount + (likedMap[currentVideo.id] ? 1 : 0)}
            </span>
          </button>

          {/* Comments */}
          <button
            type="button"
            onClick={() => toast.info('Bình luận đang được cập nhật')}
            className="flex flex-col items-center gap-1 group cursor-pointer"
          >
            <div className="grid h-11 w-11 place-items-center rounded-full bg-black/50 backdrop-blur-md text-white transition-transform group-hover:scale-110">
              <MessageCircle size={22} />
            </div>
            <span className="text-[11px] font-bold drop-shadow-sm">
              {currentVideo.commentsCount}
            </span>
          </button>

          {/* Share */}
          <button
            type="button"
            onClick={handleShare}
            className="flex flex-col items-center gap-1 group cursor-pointer"
          >
            <div className="grid h-11 w-11 place-items-center rounded-full bg-black/50 backdrop-blur-md text-white transition-transform group-hover:scale-110">
              <Share2 size={20} />
            </div>
            <span className="text-[11px] font-bold drop-shadow-sm">Chia sẻ</span>
          </button>
        </div>

        {/* Bottom Left Info & Yellow Cart Button */}
        <div className="absolute left-0 right-16 bottom-0 z-10 p-4 bg-gradient-to-t from-black/90 via-black/50 to-transparent text-white">
          {/* Creator Name */}
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-bold text-white drop-shadow-sm">
              @{currentVideo.creatorName}
            </span>
            <span className="rounded bg-white/20 px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider text-white">
              Curator
            </span>
          </div>

          {/* Description & Hashtags */}
          <p className="line-clamp-2 text-xs text-white/90 leading-snug drop-shadow-sm">
            {currentVideo.description}
          </p>

          {/* 🌟 NÚT GIỎ HÀNG VÀNG NỔI BẬT (Yellow Cart Pinning Button) 🌟 */}
          {currentVideo.pinnedProducts.length > 0 && (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setIsBagOpen(true)}
                className="group flex items-center gap-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 px-3.5 py-2 text-xs font-bold shadow-lg transition-all transform hover:scale-102 cursor-pointer border border-amber-300"
              >
                <div className="grid h-5 w-5 place-items-center rounded-full bg-stone-950 text-amber-400">
                  <ShoppingBag size={12} className="stroke-[2.5]" />
                </div>
                <span>Túi hàng ghim ({currentVideo.pinnedProducts.length})</span>
                <span className="ml-1 rounded-full bg-stone-950/15 px-1.5 py-0.2 text-[10px] font-extrabold text-stone-900">
                  Xem ngay
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Bottom Sheet: Pinned Products Bag */}
        {isBagOpen && (
          <div className="absolute inset-x-0 bottom-0 z-30 max-h-[75%] bg-white rounded-t-2xl shadow-2xl p-4 text-ink flex flex-col animate-in slide-in-from-bottom duration-200">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <div className="grid h-7 w-7 place-items-center rounded-full bg-amber-400 text-stone-950">
                  <ShoppingBag size={14} className="stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
                    Sản phẩm được ghim ({currentVideo.pinnedProducts.length})
                  </h3>
                  <p className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                    <ShieldCheck size={12} />
                    <span>Nguồn video chính thức · Bảo lãnh Escrow</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsBagOpen(false)}
                className="rounded-full p-1 text-ink-soft hover:bg-paper-emit transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* List of Pinned Products */}
            <div className="divide-y divide-line/60 overflow-y-auto py-2 space-y-2 flex-1">
              {currentVideo.pinnedProducts.map((p) => (
                <div key={p.id} className="pt-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={p.image}
                      alt={p.name}
                      className="h-14 w-14 rounded-md object-cover border border-line shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="line-clamp-1 text-xs font-bold text-ink">{p.name}</p>
                      <p className="text-[10px] text-ink-soft flex items-center gap-1 mt-0.5">
                        <Store size={10} />
                        <span>{p.shopName}</span>
                      </p>
                      <div className="flex items-baseline gap-1.5 mt-1">
                        <span className="tnum text-xs font-bold text-accent">
                          {formatVND(p.price)}
                        </span>
                        {p.originalPrice && (
                          <span className="tnum text-[10px] text-ink-soft line-through">
                            {formatVND(p.originalPrice)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 shrink-0">
                    <Button
                      className="text-[11px] h-7 px-2.5 bg-accent text-white hover:bg-accent-strong"
                      onClick={() => handleAddToCart(p, false)}
                    >
                      Thêm giỏ
                    </Button>
                    <button
                      type="button"
                      className="text-[10px] font-bold text-accent underline text-center hover:opacity-80 cursor-pointer"
                      onClick={() => handleAddToCart(p, true)}
                    >
                      Mua ngay
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Up / Down Navigation Chevrons */}
      <div className="hidden sm:flex flex-col gap-3 absolute right-6 top-1/2 -translate-y-1/2 z-20">
        <button
          type="button"
          onClick={handlePrev}
          disabled={currentIndex === 0}
          className="grid h-11 w-11 place-items-center rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white backdrop-blur-md transition-colors cursor-pointer"
          title="Video trước (Phím Mũi tên lên)"
        >
          <ChevronUp size={22} />
        </button>
        <button
          type="button"
          onClick={handleNext}
          disabled={currentIndex === filteredVideos.length - 1}
          className="grid h-11 w-11 place-items-center rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white backdrop-blur-md transition-colors cursor-pointer"
          title="Video tiếp theo (Phím Mũi tên xuống)"
        >
          <ChevronDown size={22} />
        </button>
      </div>
    </div>
  );
}