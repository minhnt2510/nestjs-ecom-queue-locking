import React, { useState } from 'react';
import {
  Rss,
  Plus,
  Trash2,
  Users,
  Layers,
  Clock,
  ShoppingBag,
  ExternalLink,
  MessageCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../auth/AuthContext';
import {
  useMySellerPosts,
  useDeletePostMutation,
  type SellerPostItem,
} from '../../api/social-feed';
import { SellerPostComposer } from '../../components/seller/SellerPostComposer';
import { formatDateTime, formatVND } from '../../lib/format';

export function SellerPostsPage() {
  const { user } = useAuth();
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [page, setPage] = useState(1);

  const { data: postsData, isLoading, refetch } = useMySellerPosts(page, 20);
  const deleteMutation = useDeletePostMutation();

  const posts = postsData?.data ?? [];
  const total = postsData?.total ?? 0;

  const handleDelete = async (postId: number) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa bài đăng này không?')) return;
    try {
      await deleteMutation.mutateAsync(postId);
      toast.success('Đã xóa bài đăng');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Không thể xóa bài đăng');
    }
  };

  return (
    <div className="min-h-screen bg-body-bg py-8">
      <div className="mx-auto max-w-6xl px-4">
        {/* Top Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-ink flex items-center gap-2.5">
              <Rss size={24} className="text-accent" />
              <span>Quản Lý Bài Đăng Gian Hàng</span>
            </h1>
            <p className="text-xs sm:text-sm text-ink-soft mt-1">
              Đăng tin tức, cập nhật hàng mới và tương tác với khách hàng đang theo dõi shop.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsComposerOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-accent/90 transition-all active:scale-95 cursor-pointer self-start sm:self-auto"
          >
            <Plus size={16} />
            <span>Tạo bài đăng mới</span>
          </button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="rounded-xl border border-line/60 bg-white p-4 shadow-xs flex items-center gap-3.5">
            <div className="grid h-12 w-12 place-items-center rounded-xl bg-accent/10 text-accent">
              <Layers size={22} />
            </div>
            <div>
              <p className="text-xs text-ink-soft">Tổng bài đăng</p>
              <p className="text-xl font-bold text-ink">{total}</p>
            </div>
          </div>

          <div className="rounded-xl border border-line/60 bg-white p-4 shadow-xs flex items-center gap-3.5">
            <div className="grid h-12 w-12 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
              <Users size={22} />
            </div>
            <div>
              <p className="text-xs text-ink-soft">Kênh tiếp cận</p>
              <p className="text-sm font-bold text-ink">Bắn tin trực tiếp tới Followers</p>
            </div>
          </div>

          <div className="rounded-xl border border-line/60 bg-white p-4 shadow-xs flex items-center gap-3.5">
            <div className="grid h-12 w-12 place-items-center rounded-xl bg-amber-50 text-amber-600">
              <ShoppingBag size={22} />
            </div>
            <div>
              <p className="text-xs text-ink-soft">Gắn sản phẩm</p>
              <p className="text-sm font-bold text-ink">Hỗ trợ mua hàng 1 chạm</p>
            </div>
          </div>
        </div>

        {/* Posts List */}
        <div className="rounded-2xl border border-line/60 bg-white shadow-xs overflow-hidden">
          <div className="p-4 border-b border-line flex items-center justify-between">
            <h2 className="font-bold text-sm text-ink">Danh sách bài đã đăng ({total})</h2>
          </div>

          {isLoading ? (
            <div className="p-8 text-center text-sm text-ink-soft">Đang tải danh sách bài đăng...</div>
          ) : posts.length === 0 ? (
            <div className="p-12 text-center">
              <Rss size={40} className="mx-auto text-ink-soft/40 mb-3" />
              <p className="font-semibold text-sm text-ink">Bạn chưa đăng bài viết nào</p>
              <p className="text-xs text-ink-soft mt-1 mb-4 max-w-sm mx-auto">
                Hãy đăng bài viết đầu tiên để chia sẻ về sản phẩm mới hoặc các chương trình ưu đãi đặc biệt tới khách hàng!
              </p>
              <button
                type="button"
                onClick={() => setIsComposerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent/90 transition-colors"
              >
                <Plus size={14} />
                <span>Đăng bài ngay</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-line/40">
              {posts.map((post) => {
                const productName = post.product?.translations?.[0]?.name;
                const productPrice = post.product?.basePrice ?? 0;

                return (
                  <div key={post.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-paper/40 transition-colors">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-2 text-xs text-ink-soft">
                        <span className="font-semibold text-accent uppercase tracking-wider text-[10px] bg-accent/10 px-2 py-0.5 rounded-full">
                          {post.type}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Clock size={12} />
                          {formatDateTime(post.createdAt)}
                        </span>
                      </div>

                      <p className="text-sm text-ink whitespace-pre-line leading-relaxed">
                        {post.content}
                      </p>

                      {/* Images preview */}
                      {post.images && post.images.length > 0 && (
                        <div className="flex gap-2 pt-1">
                          {post.images.map((img, i) => (
                            <img
                              key={i}
                              src={img}
                              alt=""
                              className="h-16 w-16 rounded-lg object-cover border border-line"
                            />
                          ))}
                        </div>
                      )}

                      {/* Attached Product */}
                      {post.product && productName && (
                        <div className="inline-flex items-center gap-2.5 rounded-lg border border-line bg-paper px-3 py-1.5 text-xs text-ink mt-2">
                          <ShoppingBag size={14} className="text-accent" />
                          <span className="font-medium">{productName}</span>
                          <span className="font-bold text-accent">{formatVND(productPrice)}</span>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="shrink-0 flex items-center gap-2 self-end sm:self-start">
                      <button
                        type="button"
                        onClick={() => handleDelete(post.id)}
                        disabled={deleteMutation.isPending}
                        className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
                        title="Xóa bài đăng"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Composer */}
        <SellerPostComposer
          isOpen={isComposerOpen}
          onClose={() => setIsComposerOpen(false)}
          onCreated={() => refetch()}
        />
      </div>
    </div>
  );
}
