import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Store,
  Clock,
  Heart,
  ExternalLink,
  MessageCircle,
  Share2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  useLikePostMutation,
  type SellerPostItem,
} from '@/features/feed/api/feed';
import { FollowButton } from '@/features/feed/components/FollowButton';
import { formatVND, formatDateTime, imageUrl } from '@/utils/format';
import { tr } from '@/lib/i18n';

export function SellerPostCard({ post }: { post: SellerPostItem }) {
  const [likes, setLikes] = useState(post.likesCount || 0);
  const [hasLiked, setHasLiked] = useState(!!post.liked);

  const likeMutation = useLikePostMutation();

  const shopName = post.seller.shop?.name || post.seller.name;
  const avatarUrl = post.seller.shop?.logo || post.seller.avatar;

  // GĐ7.5: thích / bỏ thích, mỗi người một lượt (server đếm); cần đăng nhập.
  const handleLike = async () => {
    const before = { likes, hasLiked };
    setHasLiked(!hasLiked);
    setLikes((prev) => Math.max(0, prev + (hasLiked ? -1 : 1)));
    try {
      const res = await likeMutation.mutateAsync(post.id);
      setLikes(res.likesCount);
      setHasLiked(res.liked);
    } catch (err) {
      setLikes(before.likes);
      setHasLiked(before.hasLiked);
      const status = (err as { response?: { status?: number } })?.response?.status;
      toast.error(status === 401 ? tr('feed.dang_nhap_de_thich_bai_viet') : tr('feed.khong_thich_duoc_bai_viet_thu'));
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: shopName,
        text: post.content,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success(tr('feed.da_sao_chep_lien_ket_bai'));
    }
  };

  return (
    <article className="rounded-xs border border-line/70 bg-white transition-colors hover:border-line-strong overflow-hidden">
      {/* ── Header ── */}
      <div className="flex items-center justify-between p-4 border-b border-line/40">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to={`/shop/${post.seller.id}`}
            className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-line bg-paper-emit"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={shopName}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="grid h-full w-full place-items-center bg-accent-soft text-accent font-bold text-xs">
                <Store size={16} />
              </div>
            )}
          </Link>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Link
                to={`/shop/${post.seller.id}`}
                className="font-bold text-sm text-ink hover:text-accent truncate transition-colors"
              >
                {shopName}
              </Link>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-ink-soft mt-0.5">
              <span className="flex items-center gap-1">
                <Clock size={11} />
                {formatDateTime(post.createdAt)}
              </span>
              {post.seller._count?.followers !== undefined && (
                <>
                  <span>•</span>
                  <span>{post.seller._count.followers} {tr('feed.theo_doi_2')}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Follow button */}
        <div className="shrink-0">
          <FollowButton
            sellerId={post.seller.id}
            initialFollowing={post.isFollowing}
            size="sm"
          />
        </div>
      </div>

      {/* ── Content Text ── */}
      <div className="p-4 pt-3 text-ink text-sm leading-relaxed whitespace-pre-line">
        {post.content}
      </div>

      {/* ── Post Images Grid — Strict Uniform Aspect Ratios ── */}
      {post.images && post.images.length > 0 && (
        <div className="px-4 pb-3">
          <div
            className={`grid gap-2 overflow-hidden ${
              post.images.length === 1
                ? 'grid-cols-1'
                : post.images.length === 2
                ? 'grid-cols-2'
                : 'grid-cols-3'
            }`}
          >
            {post.images.slice(0, 3).map((img, idx) => (
              <div
                key={idx}
                className={`relative rounded-xs border border-line bg-paper-emit overflow-hidden group cursor-pointer ${
                  post.images.length === 1 ? 'aspect-[16/9]' : 'aspect-[4/3]'
                }`}
              >
                <img
                  src={img}
                  alt={`Post image ${idx + 1}`}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-103"
                  loading="lazy"
                />
                {idx === 2 && post.images.length > 3 && (
                  <div className="absolute inset-0 bg-ink/60 flex items-center justify-center text-white font-bold text-sm tracking-wider">
                    +{post.images.length - 3} {tr('feed.anh')}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Sản phẩm gắn trong bài ── */}
      {(post.products?.length ?? 0) > 0 && (
        <div className="mx-4 mb-3 space-y-2">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-accent">{tr('feed.san_pham_trong_bai')}</span>
          {post.products!.map((p) => (
            <Link
              key={p.id}
              to={`/products/${p.id}`}
              className="flex items-center justify-between gap-3 rounded-xs border border-line-strong bg-paper-emit/30 p-2 hover:border-accent"
            >
              <span className="flex min-w-0 items-center gap-3">
                {p.image ? (
                  <img src={imageUrl(p.image)} alt={p.name} className="h-11 w-11 shrink-0 rounded-xs border border-line bg-white object-cover" />
                ) : (
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xs border border-line bg-white text-ink-soft">
                    <Store size={16} />
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-ink">{p.name}</span>
                  <span className="block text-sm font-bold text-ink">{formatVND(p.price)}</span>
                </span>
              </span>
              <ExternalLink size={12} className="shrink-0 text-accent" />
            </Link>
          ))}
        </div>
      )}

      {/* ── Attached Product Box (bài cũ chưa có danh sách sản phẩm) ── */}
      {/* ── Footer Actions with Functional Like & Share ── */}
      <div className="flex items-center justify-between px-4 py-2 bg-paper-emit/20 border-t border-line/40 text-xs text-ink-soft">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleLike}
            className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              hasLiked ? 'text-accent font-semibold' : 'hover:text-accent'
            }`}
            title={tr('feed.tha_tim_bai_viet')}
          >
            <Heart size={14} className={hasLiked ? 'fill-accent text-accent' : ''} />
            <span>{likes}</span>
          </button>

          <Link
            to={`/shop/${post.seller.id}`}
            className="inline-flex items-center gap-1.5 hover:text-accent transition-colors"
          >
            <Store size={14} />
            <span>{tr('feed.ghe_gian_hang')}</span>
          </Link>

          <Link
            to={`/chat`}
            className="inline-flex items-center gap-1.5 hover:text-accent transition-colors"
          >
            <MessageCircle size={14} />
            <span className="hidden sm:inline">{tr('feed.nhan_tin')}</span>
          </Link>
        </div>

        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-1 hover:text-ink transition-colors cursor-pointer"
          title={tr('feed.chia_se_bai_viet')}
        >
          <Share2 size={13} />
          <span className="hidden sm:inline">{tr('feed.chia_se')}</span>
        </button>
      </div>
    </article>
  );
}
