import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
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
  Layers,
  Sparkles,
  ShoppingBag,
  Clock,
  Filter,
  AlertTriangle,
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
  const [previewPost, setPreviewPost] = useState<SellerPostItem | null>(null);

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

  const getTypeLabel = (type: SellerPostType) => {
    switch (type) {
      case 'NEW_PRODUCT':
        return 'HÀNG MỚI VỀ';
      case 'ANNOUNCEMENT':
        return 'THÔNG BÁO & ƯU ĐÃI';
      case 'STORY':
        return 'HẬU TRƯỜNG & CHẾ TÁC';
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-line/70">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-accent">
            QUẢN TRỊ NỘI DUNG GIAN HÀNG
          </span>
          <h1 className="font-display text-2xl font-bold text-ink">Bảng Tin & Bài Đăng</h1>
          <p className="text-xs text-ink-soft mt-0.5 max-w-xl">
            Xuất bản nhật ký chế tác, cập nhật hàng mới và tương tác trực tiếp với khách hàng theo dõi gian hàng.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 rounded-xs bg-accent px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-xs hover:bg-accent-strong transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus size={15} />
          <span>Tạo bài đăng mới</span>
        </button>
      </div>

      {/* ── Stats Metric Cards (Hallmark Crisp Borders, Clean Hierarchy) ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="rounded-xs border border-line/70 bg-paper-emit/50 p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft">Tổng bài viết</p>
          <p className="font-display text-2xl font-bold text-ink mt-1">{total}</p>
        </div>
        <div className="rounded-xs border border-line/70 bg-paper-emit/50 p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft">Bài đã ghim</p>
          <p className="font-display text-2xl font-bold text-accent mt-1">{pinnedCount}</p>
        </div>
        <div className="rounded-xs border border-line/70 bg-paper-emit/50 p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft">Lượt yêu thích</p>
          <p className="font-display text-2xl font-bold text-ink mt-1">{totalLikes}</p>
        </div>
        <div className="rounded-xs border border-line/70 bg-paper-emit/50 p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft">Sản phẩm liên kết</p>
          <p className="font-display text-2xl font-bold text-ink mt-1">{attachedProductsCount}</p>
        </div>
      </div>

      {/* ── Search & Filter Controls ── */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {[
            { key: 'ALL', label: 'Tất cả' },
            { key: 'PINNED', label: 'Đã ghim' },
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
                className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wider rounded-xs border transition-colors cursor-pointer ${
                  isActive
                    ? 'border-accent bg-accent text-white'
                    : 'border-line/70 bg-white text-ink-soft hover:text-ink hover:border-ink-soft/40'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft/60" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo nội dung..."
            className="w-full rounded-xs border border-line-strong bg-white pl-8 pr-3 py-1.5 text-xs text-ink placeholder:text-ink-soft/60 focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      {/* ── Posts List ── */}
      {isLoading ? (
        <div className="space-y-3 py-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="animate-pulse rounded-xs border border-line/60 p-5 space-y-3 bg-white">
              <div className="h-4 w-1/4 rounded bg-paper-emit" />
              <div className="h-14 w-full rounded bg-paper-emit" />
            </div>
          ))}
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="rounded-xs border border-line/70 bg-paper-emit/30 p-12 text-center">
          <Rss size={32} className="mx-auto text-ink-soft/40 mb-2" />
          <h3 className="font-semibold text-sm text-ink">Không có bài viết phù hợp</h3>
          <p className="text-xs text-ink-soft mt-1 max-w-sm mx-auto">
            {searchQuery
              ? 'Không tìm thấy bài viết nào chứa từ khóa tìm kiếm.'
              : 'Gian hàng của bạn chưa đăng bài viết nào trong mục này.'}
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xs bg-accent px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-accent-strong transition-colors"
          >
            <Plus size={14} />
            <span>Tạo bài đầu tiên</span>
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
                className={`rounded-xs border bg-white transition-all ${
                  post.isPinned
                    ? 'border-accent/40 shadow-xs ring-1 ring-accent/15'
                    : 'border-line/70 hover:border-line-strong'
                }`}
              >
                {/* Post Top Bar */}
                <div className="flex items-center justify-between border-b border-line/50 px-5 py-3">
                  <div className="flex items-center gap-2.5">
                    {post.isPinned && (
                      <span className="inline-flex items-center gap-1 bg-accent text-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-xs">
                        <Pin size={10} className="fill-white" />
                        <span>Đã ghim</span>
                      </span>
                    )}
                    <span className="text-[10px] font-bold uppercase tracking-wider text-accent border border-accent/20 px-2 py-0.5 rounded-xs">
                      {getTypeLabel(post.type)}
                    </span>
                    <span className="text-line-strong text-xs">•</span>
                    <span className="text-[11px] text-ink-soft">
                      {formatDateTime(post.createdAt)}
                    </span>
                  </div>

                  {/* Actions: Edit, Pin, Delete */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleTogglePin(post.id)}
                      disabled={togglePinMutation.isPending}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-xs border transition-colors cursor-pointer ${
                        post.isPinned
                          ? 'border-accent text-accent hover:bg-accent/5'
                          : 'border-line/80 text-ink-soft hover:text-ink hover:bg-paper-emit'
                      }`}
                      title={post.isPinned ? 'Bỏ ghim bài viết' : 'Ghim bài viết lên đầu'}
                    >
                      <Pin size={12} className={post.isPinned ? 'fill-accent' : ''} />
                      <span className="hidden sm:inline">{post.isPinned ? 'Bỏ ghim' : 'Ghim'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenEdit(post)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-ink-soft hover:text-ink border border-line/80 hover:bg-paper-emit rounded-xs transition-colors cursor-pointer"
                      title="Chỉnh sửa bài viết"
                    >
                      <Edit3 size={12} />
                      <span className="hidden sm:inline">Sửa</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeletingPostId(post.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-error/80 hover:text-error border border-error/20 hover:bg-error/5 rounded-xs transition-colors cursor-pointer"
                      title="Xóa bài viết"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                {/* Post Content */}
                <div className="p-5 space-y-4">
                  <p className="text-sm text-ink leading-relaxed whitespace-pre-line">
                    {post.content}
                  </p>

                  {/* Post Gallery — Strict, Uniform Aspect Ratios */}
                  {post.images && post.images.length > 0 && (
                    <div
                      className={`grid gap-2.5 ${
                        post.images.length === 1
                          ? 'grid-cols-1 max-w-md'
                          : post.images.length === 2
                          ? 'grid-cols-2 max-w-lg'
                          : 'grid-cols-3 max-w-2xl'
                      }`}
                    >
                      {post.images.map((img, i) => (
                        <div
                          key={i}
                          className="aspect-[4/3] rounded-xs overflow-hidden border border-line bg-paper-emit"
                        >
                          <img
                            src={img}
                            alt=""
                            className="h-full w-full object-cover hover:scale-102 transition-transform duration-300"
                            loading="lazy"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Attached Product Box */}
                  {product && (
                    <div className="flex items-center justify-between gap-4 p-3 rounded-xs border border-line/80 bg-paper-emit/40 max-w-lg">
                      <div className="flex items-center gap-3">
                        {productImg ? (
                          <img
                            src={productImg}
                            alt=""
                            className="h-12 w-12 rounded-xs object-cover border border-line shrink-0"
                          />
                        ) : (
                          <div className="h-12 w-12 rounded-xs bg-paper border border-line grid place-items-center shrink-0">
                            <ShoppingBag size={18} className="text-ink-soft/40" />
                          </div>
                        )}
                        <div>
                          <p className="text-xs font-bold text-ink line-clamp-1">{productName}</p>
                          <p className="text-xs font-bold text-accent mt-0.5">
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

                {/* Post Footer Metrics */}
                <div className="flex items-center justify-between px-5 py-2.5 border-t border-line/40 bg-paper-emit/20 text-xs text-ink-soft">
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1.5">
                      <Heart size={13} className="text-accent fill-accent/15" />
                      <span>{post.likesCount || 0} yêu thích</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Eye size={13} />
                      <span>Hiển thị trên Bảng Tin</span>
                    </span>
                  </div>

                  <Link
                    to="/"
                    className="hover:text-ink hover:underline transition-colors flex items-center gap-1"
                  >
                    <span>Xem trên Feed người mua</span>
                    <span aria-hidden>↗</span>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-sm bg-white p-6 shadow-2xl border border-line">
            <div className="flex items-center gap-3 text-error mb-3">
              <AlertTriangle size={22} />
              <h3 className="font-bold text-base text-ink">Xác nhận xóa bài đăng?</h3>
            </div>
            <p className="text-xs text-ink-soft leading-relaxed">
              Bài viết sẽ được gỡ khỏi Bảng Tin chung và trang của gian hàng. Thao tác này không thể hoàn tác.
            </p>
            <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-line">
              <button
                type="button"
                onClick={() => setDeletingPostId(null)}
                className="rounded-xs border border-line-strong px-4 py-2 text-xs font-semibold uppercase tracking-wider text-ink hover:bg-paper-emit transition-colors"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleteMutation.isPending}
                className="rounded-xs bg-error px-5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-error/90 transition-colors disabled:opacity-50"
              >
                {deleteMutation.isPending ? 'Đang xóa...' : 'Xóa vĩnh viễn'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
