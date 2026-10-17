import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import {
  Rss,
  Plus,
  Trash2,
  Edit3,
  Pin,
  Heart,
  Eye,
  Search,
  ExternalLink,
  ShoppingBag,
  Clock,
  AlertTriangle,
  Sparkles,
  Layers,
  X,
  Lightbulb,
  MessageSquare,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../auth/AuthContext';
import {
  useMySellerPosts,
  useDeletePostMutation,
  useTogglePinPostMutation,
  type SellerPostItem,
  type SellerPostType,
} from '../../api/social-feed';
import { SellerPostComposer } from '../../components/seller/SellerPostComposer';
import { formatDateTime, formatVND } from '../../lib/format';

export function SellerPostsPage() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<SellerPostItem | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<number | null>(null);
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'PINNED' | SellerPostType>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const { data: postsData, isLoading, refetch } = useMySellerPosts(page, 50);
  const deleteMutation = useDeletePostMutation();
  const togglePinMutation = useTogglePinPostMutation();

  const posts = postsData?.data ?? [];
  const total = postsData?.total ?? 0;

  // Filter & Search logic
  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      // Type / Pin filter
      if (activeFilter === 'PINNED' && !post.isPinned) return false;
      if (activeFilter !== 'ALL' && activeFilter !== 'PINNED' && post.type !== activeFilter) return false;

      // Keyword search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchContent = post.content.toLowerCase().includes(q);
        const matchProduct = post.product?.translations[0]?.name.toLowerCase().includes(q);
        return matchContent || matchProduct;
      }
      return true;
    });
  }, [posts, activeFilter, searchQuery]);

  // Aggregate stats
  const pinnedCount = useMemo(() => posts.filter((p) => p.isPinned).length, [posts]);
  const totalLikes = useMemo(
    () => posts.reduce((sum, p) => sum + (p.likesCount || 0), 0),
    [posts]
  );
  const attachedProductsCount = useMemo(() => posts.filter((p) => !!p.productId).length, [posts]);

  const handleOpenCreate = () => {
    setEditingPost(null);
    setComposerOpen(true);
  };

  const handleOpenEdit = (post: SellerPostItem) => {
    setEditingPost(post);
    setComposerOpen(true);
  };

  const handleTogglePin = async (postId: number) => {
    try {
      await togglePinMutation.mutateAsync(postId);
      toast.success('Đã cập nhật trạng thái ghim bài viết');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Không thể thay đổi trạng thái ghim');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingPostId) return;
    try {
      await deleteMutation.mutateAsync(deletingPostId);
      toast.success('Đã xóa bài đăng khỏi bảng tin');
      setDeletingPostId(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Không thể xóa bài đăng');
    }
  };

  const renderTypeBadge = (type: SellerPostType) => {
    switch (type) {
      case 'NEW_PRODUCT':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200/80">
            <Sparkles size={11} className="text-emerald-600 shrink-0" />
            Hàng mới về
          </span>
        );
      case 'ANNOUNCEMENT':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 border border-amber-300/80 shadow-2xs">
            <Rss size={11} className="text-amber-700 shrink-0" />
            Thông báo &amp; Ưu đãi
          </span>
        );
      case 'STORY':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-2.5 py-0.5 text-[11px] font-semibold text-purple-700 border border-purple-200/80">
            <Layers size={11} className="text-purple-600 shrink-0" />
            Hậu trường &amp; Chế tác
          </span>
        );
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-12">
      {/* ── Page Header Bar ── */}
      <div className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-ink">
            <span className="inline-block h-5 w-2 rounded-full bg-accent" />
            Bảng Tin &amp; Bài Đăng Gian Hàng
          </h1>
          <p className="mt-1 text-xs text-ink-soft">
            Xuất bản nhật ký chế tác, cập nhật sản phẩm mới &amp; tương tác trực tiếp với người theo dõi
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white shadow-xs transition-all hover:bg-accent-strong shrink-0"
        >
          <Plus size={15} />
          <span>Tạo bài đăng mới</span>
        </button>
      </div>

      {/* ── Main 2-Column Layout Grid (2/3 Feed + Narrow Sidebar) ── */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_260px]">
        {/* LEFT COLUMN: Feed & Posts */}
        <div className="space-y-4">
          {/* Filter Bar & Search Card */}
          <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-xs p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            {/* Filter Tabs (Single Row Scrollable, Never Wrap) */}
            <div className="flex items-center gap-1 overflow-x-auto whitespace-nowrap flex-nowrap no-scrollbar py-0.5">
              {[
                { key: 'ALL', label: `Tất cả (${posts.length})` },
                { key: 'PINNED', label: `Đã ghim (${pinnedCount})` },
                { key: 'NEW_PRODUCT', label: 'Hàng mới' },
                { key: 'ANNOUNCEMENT', label: 'Thông báo' },
                { key: 'STORY', label: 'Hậu trường' },
              ].map((tab) => {
                const isActive = activeFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveFilter(tab.key as any)}
                    className={clsx(
                      'rounded-xl px-3 py-1.5 text-xs font-semibold transition-all shrink-0',
                      isActive
                        ? 'bg-accent text-white shadow-2xs'
                        : 'text-ink-soft hover:bg-stone-100 hover:text-ink'
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="relative min-w-0 sm:w-56 shrink-0">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft shrink-0"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm nội dung, SP…"
                className="w-full h-8 rounded-xl border border-line bg-white py-1.5 pl-9 pr-8 text-xs font-medium text-ink placeholder:text-ink-soft outline-none focus:border-accent shadow-2xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Posts Feed */}
          {isLoading ? (
            <div className="space-y-4 py-4">
              {[1, 2].map((i) => (
                <div key={i} className="animate-pulse rounded-2xl border border-line p-5 space-y-3 bg-white">
                  <div className="h-4 w-1/4 rounded bg-stone-100" />
                  <div className="h-14 w-full rounded bg-stone-100" />
                </div>
              ))}
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="rounded-2xl border border-line bg-white p-12 text-center shadow-xs">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-stone-100 text-ink-soft mx-auto mb-3">
                <Rss size={24} />
              </div>
              <p className="text-sm font-bold text-ink">
                {searchQuery ? 'Không tìm thấy bài viết phù hợp' : 'Chưa có bài viết nào'}
              </p>
              <p className="max-w-xs text-xs text-ink-soft mx-auto mt-1">
                {searchQuery
                  ? 'Thử tìm kiếm với từ khóa khác hoặc xóa bộ lọc'
                  : 'Đăng bài viết đầu tiên để cập nhật tin tức & kết nối với người mua hàng.'}
              </p>
              <button
                type="button"
                onClick={handleOpenCreate}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white shadow-xs"
              >
                <Plus size={15} /> Tạo bài viết ngay
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredPosts.map((post) => {
                const product = post.product;
                const productName = product?.translations[0]?.name;
                const productPrice = product?.basePrice ?? 0;
                const productImg = product?.skus[0]?.images?.[0] || '';

                return (
                  <article
                    key={post.id}
                    className={clsx(
                      'rounded-2xl border bg-white transition-all overflow-hidden shadow-xs',
                      post.isPinned
                        ? 'border-accent/40 ring-1 ring-accent/20'
                        : 'border-line hover:border-line-strong'
                    )}
                  >
                    {/* Post Card Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-stone-50/50 px-4 py-3 sm:px-5">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        {post.isPinned && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-accent text-white px-2.5 py-0.5 text-[11px] font-bold shadow-2xs">
                            <Pin size={11} className="fill-white shrink-0" />
                            Đã ghim
                          </span>
                        )}
                        {post.scheduled && (
                          <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                            Hẹn đăng {post.publishAt ? formatDateTime(post.publishAt) : ''}
                          </span>
                        )}
                        {renderTypeBadge(post.type)}
                        <span className="text-stone-300 text-xs">•</span>
                        <span className="text-[11px] font-mono text-ink-soft">
                          {formatDateTime(post.publishedAt ?? post.createdAt)}
                        </span>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleTogglePin(post.id)}
                          disabled={togglePinMutation.isPending}
                          className={clsx(
                            'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all shadow-2xs',
                            post.isPinned
                              ? 'border-accent text-accent bg-accent/5 hover:bg-accent/10'
                              : 'border-line bg-white text-ink-soft hover:text-ink hover:border-line-strong'
                          )}
                          title={post.isPinned ? 'Bỏ ghim bài viết' : 'Ghim bài viết lên đầu'}
                        >
                          <Pin size={12} className={post.isPinned ? 'fill-accent' : ''} />
                          <span>{post.isPinned ? 'Bỏ ghim' : 'Ghim'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenEdit(post)}
                          className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink hover:border-accent hover:text-accent transition-all shadow-2xs"
                          title="Chỉnh sửa bài viết"
                        >
                          <Edit3 size={12} />
                          <span>Sửa</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeletingPostId(post.id)}
                          className="inline-flex items-center justify-center p-1.5 rounded-lg text-ink-soft hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          title="Xóa bài viết"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Post Content Body */}
                    <div className="p-4 sm:p-5 space-y-3.5">
                      <p className="text-xs sm:text-sm text-ink leading-relaxed whitespace-pre-line">
                        {post.content}
                      </p>

                      {/* Gallery */}
                      {post.images && post.images.length > 0 && (
                        <div
                          className={`grid gap-2.5 ${
                            post.images.length === 1
                              ? 'grid-cols-1 max-w-md'
                              : post.images.length === 2
                              ? 'grid-cols-2 max-w-lg'
                              : 'grid-cols-3 max-w-xl'
                          }`}
                        >
                          {post.images.map((img, i) => (
                            <div
                              key={i}
                              className="aspect-[4/3] rounded-xl overflow-hidden border border-line bg-stone-100"
                            >
                              <img
                                src={img}
                                alt=""
                                className="h-full w-full object-cover hover:scale-105 transition-transform duration-300"
                                loading="lazy"
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Linked Product Box */}
                      {(post.products?.length ?? 0) > 1 && (
                        <p className="mb-2 text-xs text-ink-soft">
                          Bài gắn {post.products!.length} sản phẩm: {post.products!.map((p) => p.name).join(', ')}
                        </p>
                      )}
                      {product && (
                        <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-line bg-stone-50/70 max-w-md hover:border-accent/40 transition-colors">
                          <div className="flex items-center gap-3 min-w-0">
                            {productImg ? (
                              <img
                                src={productImg}
                                alt=""
                                className="h-10 w-10 rounded-lg object-cover border border-line shrink-0"
                              />
                            ) : (
                              <div className="h-10 w-10 rounded-lg bg-stone-200 border border-line grid place-items-center shrink-0">
                                <ShoppingBag size={16} className="text-ink-soft" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-ink truncate" title={productName}>
                                {productName}
                              </p>
                              <p className="text-xs font-bold text-accent mt-0.5 tabular-nums">
                                {formatVND(productPrice)}
                              </p>
                            </div>
                          </div>

                          <Link
                            to={`/products/${product.id}`}
                            target="_blank"
                            className="text-xs font-semibold text-accent hover:underline shrink-0 flex items-center gap-1"
                          >
                            <span>Xem chi tiết</span>
                            <ExternalLink size={12} />
                          </Link>
                        </div>
                      )}
                    </div>

                    {/* Post Card Footer */}
                    <div className="flex items-center justify-between px-4 py-2.5 border-t border-line bg-stone-50/40 text-xs text-ink-soft">
                      <div className="flex items-center gap-4">
                        <span className="flex items-center gap-1.5 font-medium">
                          <Heart size={14} className="text-rose-500 fill-rose-500/20 shrink-0" />
                          <span>{post.likesCount || 0} yêu thích</span>
                        </span>
                        {/* GĐ7.6: lượt bấm sản phẩm và đơn đến từ bài */}
                        <span className="flex items-center gap-1.5 font-medium" title="Lượt bấm vào sản phẩm trong bài">
                          <Eye size={14} className="shrink-0" />
                          <span>{post.stats?.clicks ?? post.clickCount ?? 0} lượt bấm</span>
                        </span>
                        <span className="font-medium" title="Đơn có nguồn từ bài này (không tính đơn hủy)">
                          {post.stats?.orders ?? 0} đơn · {formatVND(post.stats?.revenue ?? 0)}
                        </span>
                      </div>

                      <Link
                        to="/"
                        className="hover:text-accent font-semibold transition-colors flex items-center gap-1 text-xs"
                      >
                        <span>Xem trên Feed người mua</span>
                        <ExternalLink size={12} />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Sidebar Stats & Quick Actions (1/3 Width) */}
        <div className="space-y-4">
          {/* KPI Stats Block (Grid 2x2) */}
          <div className="rounded-2xl border border-line bg-white p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-line pb-2.5">
              <span className="text-xs font-bold text-ink flex items-center gap-2">
                <Sparkles size={15} className="text-accent" />
                Thống kê Bảng tin
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {/* Stat 1 */}
              <div className="p-3 rounded-xl bg-stone-50 border border-line/70">
                <div className="flex items-center justify-between text-[11px] font-bold text-ink-soft mb-1">
                  <span>Bài viết</span>
                  <span className="p-1.5 rounded-lg bg-rose-50 text-accent">
                    <Rss size={14} />
                  </span>
                </div>
                <div className="tnum text-xl font-extrabold text-ink tracking-tight">{total}</div>
              </div>

              {/* Stat 2 */}
              <div className="p-3 rounded-xl bg-stone-50 border border-line/70">
                <div className="flex items-center justify-between text-[11px] font-bold text-ink-soft mb-1">
                  <span>Đã ghim</span>
                  <span className="p-1.5 rounded-lg bg-amber-50 text-amber-700">
                    <Pin size={14} />
                  </span>
                </div>
                <div className="tnum text-xl font-extrabold text-amber-700 tracking-tight">{pinnedCount}</div>
              </div>

              {/* Stat 3 */}
              <div className="p-3 rounded-xl bg-stone-50 border border-line/70">
                <div className="flex items-center justify-between text-[11px] font-bold text-ink-soft mb-1">
                  <span>Yêu thích</span>
                  <span className="p-1.5 rounded-lg bg-rose-50 text-rose-600">
                    <Heart size={14} />
                  </span>
                </div>
                <div className="tnum text-xl font-extrabold text-rose-600 tracking-tight">{totalLikes}</div>
              </div>

              {/* Stat 4 */}
              <div className="p-3 rounded-xl bg-stone-50 border border-line/70">
                <div className="flex items-center justify-between text-[11px] font-bold text-ink-soft mb-1">
                  <span>SP đính kèm</span>
                  <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
                    <ShoppingBag size={14} />
                  </span>
                </div>
                <div className="tnum text-xl font-extrabold text-blue-700 tracking-tight">{attachedProductsCount}</div>
              </div>
            </div>
          </div>

          {/* Seller Tips Card */}
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 space-y-2.5">
            <h4 className="text-xs font-bold text-amber-900 flex items-center gap-2">
              <Lightbulb size={15} className="text-amber-600 shrink-0" />
              <span>Mẹo tăng tương tác</span>
            </h4>
            <ul className="space-y-2 text-xs text-amber-900/80 leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="text-amber-600 font-bold">•</span>
                <span>Bài đăng có đính kèm sản phẩm sở hữu tỷ lệ chốt đơn cao hơn 40%.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-amber-600 font-bold">•</span>
                <span>Thường xuyên ghim các chương trình ưu đãi lớn lên đầu bảng tin.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* ── Modal Soạn thảo / Chỉnh sửa ── */}
      <SellerPostComposer
        isOpen={composerOpen}
        onClose={() => {
          setComposerOpen(false);
          setEditingPost(null);
        }}
        onSuccess={() => refetch()}
        initialPost={editingPost}
      />

      {/* ── Modal Xác nhận Xóa bài viết ── */}
      {deletingPostId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-line">
            <div className="flex items-center gap-3 text-rose-600 mb-3">
              <AlertTriangle size={22} />
              <h3 className="font-bold text-base text-ink">Xác nhận xóa bài đăng?</h3>
            </div>
            <p className="text-xs text-ink-soft leading-relaxed">
              Bài viết sẽ bị gỡ vĩnh viễn khỏi Bảng Tin chung và trang của gian hàng. Thao tác này không thể hoàn tác.
            </p>
            <div className="flex items-center justify-end gap-2.5 mt-6 pt-4 border-t border-line">
              <button
                type="button"
                onClick={() => setDeletingPostId(null)}
                className="rounded-xl border border-line px-4 py-2 text-xs font-semibold text-ink hover:bg-stone-50 transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleteMutation.isPending}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 transition-colors disabled:opacity-50 shadow-2xs"
              >
                {deleteMutation.isPending ? 'Đang xóa...' : 'Xóa bài viết'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
