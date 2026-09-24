import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  ShoppingBag,
  Bell,
  Camera,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../auth/AuthContext';
import { useProductControllerFindAll } from '../../api/hooks';
import {
  useCreatePostMutation,
  useUpdatePostMutation,
  type SellerPostType,
  type SellerPostItem,
} from '../../api/social-feed';
import { pickName, formatVND } from '../../lib/format';

interface SellerPostComposerProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialPost?: SellerPostItem | null;
}

export function SellerPostComposer({
  isOpen,
  onClose,
  onSuccess,
  initialPost,
}: SellerPostComposerProps) {
  const { user } = useAuth();
  const isEditing = !!initialPost;

  const [type, setType] = useState<SellerPostType>('ANNOUNCEMENT');
  const [content, setContent] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<number | undefined>(undefined);

  const createPostMutation = useCreatePostMutation();
  const updatePostMutation = useUpdatePostMutation();

  useEffect(() => {
    if (initialPost) {
      setType(initialPost.type);
      setContent(initialPost.content);
      setImages(initialPost.images || []);
      setSelectedProductId(initialPost.productId || undefined);
    } else {
      setType('ANNOUNCEMENT');
      setContent('');
      setImages([]);
      setSelectedProductId(undefined);
    }
    setImageUrlInput('');
  }, [initialPost, isOpen]);

  // Fetch seller's own products for the picker
  const productsQuery = useProductControllerFindAll(
    { sellerId: user?.id, limit: 40 },
    { query: { enabled: isOpen && !!user?.id, select: (res) => res.data } }
  );
  const myProducts = productsQuery.data?.data ?? [];

  if (!isOpen) return null;

  const handleAddImage = (e: React.FormEvent) => {
    e.preventDefault();
    const url = imageUrlInput.trim();
    if (!url) return;
    if (images.length >= 5) {
      toast.error('Chỉ được thêm tối đa 5 hình ảnh');
      return;
    }
    setImages([...images, url]);
    setImageUrlInput('');
  };

  const handleRemoveImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      toast.error('Vui lòng nhập nội dung bài đăng');
      return;
    }

    try {
      if (isEditing && initialPost) {
        await updatePostMutation.mutateAsync({
          postId: initialPost.id,
          body: {
            type,
            content: content.trim(),
            images,
            productId: selectedProductId ?? null,
          },
        });
        toast.success('Đã cập nhật bài đăng thành công');
      } else {
        await createPostMutation.mutateAsync({
          type,
          content: content.trim(),
          images,
          productId: selectedProductId,
        });
        toast.success('Đã đăng bài thành công! Người theo dõi sẽ nhận được thông báo.');
      }

      onSuccess?.();
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Có lỗi xảy ra khi lưu bài đăng');
    }
  };

  const isPending = createPostMutation.isPending || updatePostMutation.isPending;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="relative w-full max-w-2xl rounded-sm bg-white p-6 shadow-2xl border border-line">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-line">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-accent">
              {isEditing ? 'Biên Tập Nội Dung' : 'Tạo Mới Bài Viết'}
            </span>
            <h2 className="font-display text-2xl font-bold text-ink">
              {isEditing ? 'Chỉnh Sửa Bài Đăng' : 'Đăng Tin Tức & Hàng Mới'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xs p-1.5 text-ink-soft hover:bg-paper-emit hover:text-ink transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Post Type Selector — Architectural, No Emoji Slop */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink mb-1.5">
              Phân loại bài đăng
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                {
                  id: 'NEW_PRODUCT' as const,
                  label: 'HÀNG MỚI VỀ',
                  desc: 'Gắn kèm sản phẩm mua ngay',
                },
                {
                  id: 'ANNOUNCEMENT' as const,
                  label: 'THÔNG BÁO & ƯU ĐÃI',
                  desc: 'Mở bán, lịch hẹn, cập nhật',
                },
                {
                  id: 'STORY' as const,
                  label: 'HẬU TRƯỜNG & CHẾ TÁC',
                  desc: 'Nhật ký xưởng, nghệ nhân',
                },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setType(item.id)}
                  className={`p-3 rounded-xs border text-left transition-colors cursor-pointer ${
                    type === item.id
                      ? 'border-accent bg-accent/5 ring-1 ring-accent'
                      : 'border-line hover:border-ink-soft/40 bg-white'
                  }`}
                >
                  <p className="font-bold text-xs tracking-wider text-ink uppercase">{item.label}</p>
                  <p className="text-[11px] text-ink-soft mt-1 leading-snug">{item.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Content Area */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink mb-1.5">
              Nội dung bài viết <span className="text-accent">*</span>
            </label>
            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Chia sẻ câu chuyện chế tác, nguồn cảm hứng thiết kế hoặc thông báo hàng mới về..."
              className="w-full rounded-xs border border-line-strong p-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-accent focus:outline-none"
              required
            />
          </div>

          {/* Attach Product */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink mb-1.5">
              Sản phẩm đính kèm (Tùy chọn)
            </label>
            <select
              value={selectedProductId ?? ''}
              onChange={(e) =>
                setSelectedProductId(e.target.value ? Number(e.target.value) : undefined)
              }
              className="w-full rounded-xs border border-line-strong bg-white px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
            >
              <option value="">-- Không đính kèm sản phẩm --</option>
              {myProducts.map((prod) => {
                const name = pickName(prod.translations) || prod.sku;
                return (
                  <option key={prod.id} value={prod.id}>
                    {name} — {formatVND(prod.basePrice)}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Image URLs */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                Hình ảnh bài đăng (Tối đa 5 ảnh)
              </label>
              <span className="text-[11px] text-ink-soft">{images.length}/5 ảnh</span>
            </div>
            <div className="flex gap-2 mb-2">
              <input
                type="url"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="Dán đường dẫn ảnh trực tiếp (URL)..."
                className="flex-1 rounded-xs border border-line-strong px-3 py-2 text-xs text-ink placeholder:text-ink-soft/60 focus:border-accent focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddImage}
                disabled={!imageUrlInput.trim() || images.length >= 5}
                className="rounded-xs bg-ink px-4 py-2 text-xs font-semibold text-white hover:bg-ink-soft transition-colors disabled:opacity-40"
              >
                Thêm ảnh
              </button>
            </div>

            {/* Image Preview List with uniform aspect ratio */}
            {images.length > 0 && (
              <div className="grid grid-cols-5 gap-2 pt-1">
                {images.map((img, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-square rounded-xs overflow-hidden border border-line bg-paper-emit group"
                  >
                    <img
                      src={img}
                      alt={`Preview ${idx}`}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      className="absolute inset-0 bg-ink/70 grid place-items-center text-white opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Xóa ảnh"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="rounded-xs border border-line-strong px-5 py-2 text-xs font-semibold uppercase tracking-wider text-ink hover:bg-paper-emit transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isPending || !content.trim()}
              className="inline-flex items-center gap-2 rounded-xs bg-accent px-6 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-xs hover:bg-accent-strong disabled:opacity-50 transition-colors"
            >
              {isPending ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  <span>Đang lưu...</span>
                </>
              ) : (
                <span>{isEditing ? 'Lưu thay đổi' : 'Đăng bài ngay'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
