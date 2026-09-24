import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Store,
  Clock,
  Sparkles,
  ShoppingBag,
  Bell,
  Camera,
  MessageCircle,
  ExternalLink,
  Plus,
} from 'lucide-react';
import { toast } from 'sonner';
import type { SellerPostItem } from '../../api/social-feed';
import { FollowButton } from '../FollowButton';
import { formatVND, formatDateTime } from '../../lib/format';
import { useCart } from '../../lib/useCart';

export function SellerPostCard({ post }: { post: SellerPostItem }) {
  const navigate = useNavigate();
  const { addItem, isPending: isCartPending } = useCart();

  const shopName = post.seller.shopName || post.seller.name;
  const avatarUrl = post.seller.shopSetting?.logo || post.seller.avatar;

  // Format type badge
  const typeConfig = {
    NEW_PRODUCT: {
      label: 'Sản phẩm mới',
      icon: ShoppingBag,
      className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    ANNOUNCEMENT: {
      label: 'Thông báo & Ưu đãi',
      icon: Bell,
      className: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    STORY: {
      label: 'Hậu trường & Góc nhìn',
      icon: Camera,
      className: 'bg-sky-50 text-sky-700 border-sky-200',
    },
  }[post.type];

  const TypeIcon = typeConfig.icon;

  // Attached product info
  const product = post.product;
  const productName = product?.translations?.[0]?.name;
  const productPrice = product?.basePrice ?? 0;
  let productImage = '';
  if (product?.skus?.[0]?.images) {
    try {
      const parsed = typeof product.skus[0].images === 'string'
        ? JSON.parse(product.skus[0].images)
        : product.skus[0].images;
      if (Array.isArray(parsed) && parsed.length > 0) {
        productImage = parsed[0];
      }
    } catch {
      // fallback
    }
  }

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!product) return;
    try {
      // If we have sku, add default sku
      // We can redirect or add if sku id available
      navigate(`/products/${product.id}`);
    } catch (err: any) {
      toast.error('Không thể thêm sản phẩm');
    }
  };

  return (
    <article className="rounded-xl border border-line/60 bg-white shadow-xs transition-shadow hover:shadow-md overflow-hidden">
      {/* ── Header ── */}
      <div className="flex items-center justify-between p-4 border-b border-line/40">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to={`/shop/${post.seller.id}`}
            className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full border border-line bg-paper"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={shopName}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="grid h-full w-full place-items-center bg-accent/10 text-accent font-bold text-sm">
                <Store size={18} />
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

              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${typeConfig.className}`}
              >
                <TypeIcon size={11} />
                {typeConfig.label}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs text-ink-soft mt-0.5">
              <span className="flex items-center gap-1">
                <Clock size={11} />
                {formatDateTime(post.createdAt)}
              </span>
              {post.seller._count?.sellerFollowers !== undefined && (
                <>
                  <span>•</span>
                  <span>{post.seller._count.sellerFollowers} người theo dõi</span>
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

      {/* ── Post Images Grid ── */}
      {post.images && post.images.length > 0 && (
        <div className="px-4 pb-3">
          <div
            className={`grid gap-2 rounded-lg overflow-hidden ${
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
                className="relative aspect-4/3 sm:aspect-video bg-paper overflow-hidden group cursor-pointer"
              >
                <img
                  src={img}
                  alt={`Post image ${idx + 1}`}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  loading="lazy"
                />
                {idx === 2 && post.images.length > 3 && (
                  <div className="absolute inset-0 bg-ink/60 flex items-center justify-center text-white font-bold text-base">
                    +{post.images.length - 3}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Attached Product Card ── */}
      {product && productName && (
        <div className="mx-4 mb-3.5 rounded-lg border border-accent/20 bg-accent/5 p-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {productImage ? (
              <img
                src={productImage}
                alt={productName}
                className="h-14 w-14 shrink-0 rounded-md object-cover border border-line bg-white"
              />
            ) : (
              <div className="h-14 w-14 shrink-0 rounded-md bg-white border border-line grid place-items-center text-ink-soft">
                <ShoppingBag size={20} />
              </div>
            )}
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-accent uppercase tracking-wider block">
                Sản phẩm trong bài viết
              </span>
              <p className="font-semibold text-xs text-ink truncate mt-0.5">
                {productName}
              </p>
              <p className="font-bold text-sm text-accent mt-0.5">
                {formatVND(productPrice)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to={`/products/${product.id}`}
              className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-accent/90 transition-colors"
            >
              <span>Xem ngay</span>
              <ExternalLink size={13} />
            </Link>
          </div>
        </div>
      )}

      {/* ── Footer Actions ── */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-paper/50 border-t border-line/40 text-xs text-ink-soft">
        <Link
          to={`/shop/${post.seller.id}`}
          className="inline-flex items-center gap-1.5 hover:text-accent font-medium transition-colors"
        >
          <Store size={14} />
          <span>Ghé thăm gian hàng</span>
        </Link>

        <Link
          to={`/shop/${post.seller.id}`}
          className="inline-flex items-center gap-1.5 hover:text-accent font-medium transition-colors"
        >
          <MessageCircle size={14} />
          <span>Hỏi đáp người bán</span>
        </Link>
      </div>
    </article>
  );
}
