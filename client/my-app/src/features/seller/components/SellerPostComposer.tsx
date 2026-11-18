import React, { useState, useEffect } from 'react';
import { X, Sparkles, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../auth/lib/AuthContext';
import { useProductControllerFindAll } from '../../../api/hooks';
import {
  useCreatePostMutation,
  useUpdatePostMutation,
  type SellerPostItem,
} from '../../feed/lib/api';
import { formatVND } from '../../../shared/lib/format';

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

  const [content, setContent] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  // GĐ7.5: tối đa 6 sản phẩm, hẹn giờ đăng
  const [productIds, setProductIds] = useState<number[]>([]);

  const createPostMutation = useCreatePostMutation();
  const updatePostMutation = useUpdatePostMutation();

  useEffect(() => {
    if (initialPost) {
      setContent(initialPost.content);
      setImages(initialPost.images || []);
      setProductIds(initialPost.productIds ?? []);
    } else {
      setContent('');
      setImages([]);
      setProductIds([]);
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
            content: content.trim(),
            images,
            productIds,
          },
        });
        toast.success('Đã cập nhật bài đăng thành công');
      } else {
        await createPostMutation.mutateAsync({
          content: content.trim(),
          images,
          productIds,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="relative w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-line max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-line">
          <div>
            <h2 className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-ink">
              <span className="inline-block h-5 w-2 rounded-full bg-accent" />
              {isEditing ? 'Chỉnh Sửa Bài Đăng' : 'Tạo Bài Đăng Mới'}
            </h2>
            <p className="mt-0.5 text-xs text-ink-soft">
              {isEditing
                ? 'Cập nhật nội dung & hình ảnh của bài đăng gian hàng'
                : 'Đăng thông báo, sản phẩm mới hoặc câu chuyện thương hiệu lên Bảng Tin'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-ink-soft hover:bg-stone-100 hover:text-ink transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Content Area */}
          <div>
            <label className="block text-xs font-bold text-ink mb-1.5">
              Nội dung bài viết <span className="text-accent">*</span>
            </label>
            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Chia sẻ câu chuyện chế tác, nguồn cảm hứng thiết kế hoặc thông báo hàng mới về..."
              className="w-full rounded-xl border border-line p-3 text-xs text-ink placeholder:text-ink-soft/60 focus:border-accent focus:ring-2 focus:ring-accent/15 outline-none transition-all shadow-2xs"
              required
            />
          </div>

          {/* Attach Product */}
          <div>
            <label className="block text-xs font-bold text-ink mb-1.5">
              Sản phẩm đính kèm (tối đa 6) · {productIds.length}/6
            </label>
            <div className="max-h-40 overflow-y-auto rounded-xl border border-line bg-white p-2 text-xs shadow-2xs">
              {myProducts.map((prod) => {
                const name = prod.name;
                const checked = productIds.includes(prod.id);
                return (
                  <label key={prod.id} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 hover:bg-paper-emit">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!checked && productIds.length >= 6}
                      onChange={() => setProductIds((ids) => (checked ? ids.filter((x) => x !== prod.id) : [...ids, prod.id]))}
                    />
                    <span className="min-w-0 flex-1 truncate text-ink">{name}</span>
                    <span className="text-ink-soft">{formatVND(prod.price)}</span>
                  </label>
                );
              })}
              {!myProducts.length && <p className="px-1.5 py-1 text-ink-soft">Shop chưa có sản phẩm.</p>}
            </div>
          </div>

          {/* Image URLs */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-ink">
                Hình ảnh bài đăng (Tối đa 5 ảnh)
              </label>
              <span className="text-[11px] font-mono text-ink-soft">{images.length}/5 ảnh</span>
            </div>
            <div className="flex gap-2 mb-2">
              <input
                type="url"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="Dán đường dẫn ảnh trực tiếp (URL)..."
                className="flex-1 rounded-xl border border-line px-3.5 py-2 text-xs text-ink placeholder:text-ink-soft/60 focus:border-accent focus:ring-2 focus:ring-accent/15 outline-none shadow-2xs"
              />
              <button
                type="button"
                onClick={handleAddImage}
                disabled={!imageUrlInput.trim() || images.length >= 5}
                className="rounded-xl bg-ink px-4 py-2 text-xs font-bold text-white hover:bg-accent transition-all disabled:opacity-40 shadow-2xs"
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
                    className="relative aspect-[4/3] rounded-xl overflow-hidden border border-line bg-stone-100 group"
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
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="rounded-xl border border-line px-4 py-2 text-xs font-semibold text-ink hover:bg-stone-50 transition-colors"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isPending || !content.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-accent-strong disabled:opacity-50 transition-all"
            >
              {isPending ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Đang lưu…</span>
                </>
              ) : (
                <>
                  <Sparkles size={14} />
                  <span>{isEditing ? 'Lưu thay đổi' : 'Đăng bài ngay'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
