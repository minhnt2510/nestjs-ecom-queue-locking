import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Store,
  Clock,
  Heart,
  Pin,
  ExternalLink,
  MessageCircle,
  Share2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  useLikePostMutation,
  socialFeedApi,
  type SellerPostItem,
  type SellerPostType,
} from '../../api/social-feed';
import { FollowButton } from '../FollowButton';
import { formatVND, formatDateTime, imageUrl } from '../../lib/format';

export function SellerPostCard({ post }: { post: SellerPostItem }) {
  const navigate = useNavigate();
  const [likes, setLikes] = useState(post.likesCount || 0);
  const [hasLiked, setHasLiked] = useState(!!post.liked);

  const likeMutation = useLikePostMutation();

  const shopName = post.seller.shopName || post.seller.name;
  const avatarUrl = post.seller.shopSetting?.logo || post.seller.avatar;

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
      toast.error(status === 401 ? 'Đăng nhập để thích bài viết' : 'Không thích được bài viết, thử lại sau');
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
      toast.success('Đã sao chép liên kết bài viết');
    }
  };

  // Format type badge — clean, architectural typography, no emoji stickers
  const getTypeLabel = (type: SellerPostType) => {
    switch (type) {
      case 'NEW_PRODUCT':
        return 'HÀNG MỚI VỀ';
      case 'ANNOUNCEMENT':
        return 'THÔNG BÁO';
      case 'STORY':
        return 'HẬU TRƯỜNG';
    }
  };

  // Attached product info
  const product = post.product;
  const productName = product?.translations?.[0]?.name;
  const productPrice = product?.basePrice ?? 0;
  let productImage = '';
  if (product?.skus?.[0]?.images) {
    try {
      const parsed =
        typeof product.skus[0].images === 'string'
          ? JSON.parse(product.skus[0].images)
          : product.skus[0].images;
      if (Array.isArray(parsed) && parsed.length > 0) {
        productImage = parsed[0];
      }
    } catch {
      // fallback
    }
  }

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

              {post.isPinned && (
                <span className="inline-flex items-center gap-1 bg-accent text-white px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider rounded-xs">
                  <Pin size={9} className="fill-white" />
                  <span>Ghim</span>
                </span>
              )}

              <span className="text-[10px] font-bold uppercase tracking-wider text-ink-soft border border-line px-1.5 py-0.2 rounded-xs">
                {getTypeLabel(post.type)}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-ink-soft mt-0.5">
              <span className="flex items-center gap-1">
                <Clock size={11} />
                {formatDateTime(post.publishedAt ?? post.createdAt)}
              </span>
              {post.seller._count?.sellerFollowers !== undefined && (
                <>
                  <span>•</span>
                  <span>{post.seller._count.sellerFollowers} theo dõi</span>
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
                    +{post.images.length - 3} ẢNH
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── GĐ7.5: nhiều sản phẩm trong bài; link mang ref=post để đo đơn từ bài đăng (GĐ7.6) ── */}
      {(post.products?.length ?? 0) > 0 && (
        <div className="mx-4 mb-3 space-y-2">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-accent">Sản phẩm trong bài</span>
          {post.products!.map((p) => (
            <Link
              key={p.id}
              to={`/products/${p.id}?ref=post:${post.id}`}
              onClick={() => socialFeedApi.clickPost(post.id, p.id)}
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
      {!(post.products?.length) && product && productName && (
        <div className="mx-4 mb-3 rounded-xs border border-line-strong bg-paper-emit/30 p-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {productImage ? (
              <img
                src={productImage}
                alt={productName}
                className="h-13 w-13 shrink-0 rounded-xs aspect-square object-cover border border-line bg-white"
              />
            ) : (
              <div className="h-13 w-13 shrink-0 rounded-xs bg-white border border-line grid place-items-center text-ink-soft">
                <Store size={18} />
              </div>
            )}
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-accent uppercase tracking-wider block">
                Sản phẩm trong bài
              </span>
              <p className="font-semibold text-xs text-ink truncate mt-0.5">
                {productName}
              </p>
              <p className="font-bold text-sm text-ink mt-0.5">
                {formatVND(productPrice)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to={`/products/${product.id}?ref=post:${post.id}`}
              onClick={() => socialFeedApi.clickPost(post.id, product.id)}
              className="inline-flex items-center gap-1.5 rounded-xs bg-accent px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-accent-strong transition-colors"
            >
              <span>Xem ngay</span>
              <ExternalLink size={12} />
            </Link>
          </div>
        </div>
      )}

      {/* ── Footer Actions with Functional Like & Share ── */}
      <div className="flex items-center justify-between px-4 py-2 bg-paper-emit/20 border-t border-line/40 text-xs text-ink-soft">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleLike}
            className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              hasLiked ? 'text-accent font-semibold' : 'hover:text-accent'
            }`}
            title="Thả tim bài viết"
          >
            <Heart size={14} className={hasLiked ? 'fill-accent text-accent' : ''} />
            <span>{likes}</span>
          </button>

          <Link
            to={`/shop/${post.seller.id}`}
            className="inline-flex items-center gap-1.5 hover:text-accent transition-colors"
          >
            <Store size={14} />
            <span>Ghé gian hàng</span>
          </Link>

          <Link
            to={`/chat`}
            className="inline-flex items-center gap-1.5 hover:text-accent transition-colors"
          >
            <MessageCircle size={14} />
            <span className="hidden sm:inline">Nhắn tin</span>
          </Link>
        </div>

        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-1 hover:text-ink transition-colors cursor-pointer"
          title="Chia sẻ bài viết"
        >
          <Share2 size={13} />
          <span className="hidden sm:inline">Chia sẻ</span>
        </button>
      </div>
    </article>
  );
}
