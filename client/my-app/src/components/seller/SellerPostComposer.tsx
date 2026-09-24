import React, { useState } from 'react';
import {
  X,
  Plus,
  ShoppingBag,
  Bell,
  Camera,
  Image as ImageIcon,
  Loader2,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../auth/AuthContext';
import { useProductControllerFindAll } from '../../api/hooks';
import { useCreatePostMutation, type SellerPostType } from '../../api/social-feed';
import { pickName, formatVND } from '../../lib/format';

interface SellerPostComposerProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
}

export function SellerPostComposer({
  isOpen,
  onClose,
  onCreated,
}: SellerPostComposerProps) {
  const { user } = useAuth();
  const [type, setType] = useState<SellerPostType>('ANNOUNCEMENT');
  const [content, setContent] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<number | undefined>(undefined);

  const createPostMutation = useCreatePostMutation();

  // Fetch seller's own products for the picker
  const productsQuery = useProductControllerFindAll(
    { sellerId: user?.id, limit: 30 },
    { query: { enabled: isOpen && !!user?.id, select: (res) => res.data } }
  );
  const myProducts = productsQuery.data?.data ?? [];

  if (!isOpen) return null;

  const handleAddImage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrlInput.trim()) return;
    if (images.length >= 5) {
      toast.error('Chỉ được thêm tối đa 5 hình ảnh');
      return;
    }
    setImages([...images, imageUrlInput.trim()]);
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
      await createPostMutation.mutateAsync({
        type,
        content: content.trim(),
        images,
        productId: selectedProductId,
      });

      toast.success('Đã đăng bài thành công! Tất cả người theo dõi gian hàng sẽ nhận được thông báo.');
      setContent('');
      setImages([]);
      setSelectedProductId(undefined);
      onCreated?.();
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Có lỗi xảy ra khi đăng bài');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl border border-line">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-line">
          <div>
            <h2 className="text-lg font-bold text-ink">Tạo Bài Đăng Gian Hàng</h2>
            <p className="text-xs text-ink-soft">
              Chia sẻ thông tin, sản phẩm mới và tương tác với khách hàng theo dõi shop.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-soft hover:bg-paper hover:text-ink transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Post Type Selector */}
          <div>
            <label className="block text-xs font-semibold text-ink mb-1.5">
              Loại bài đăng
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                {
                  id: 'NEW_PRODUCT' as const,
                  label: '🛍️ Hàng mới về',
                  desc: 'Gắn kèm sản phẩm để mua ngay',
                },
                {
                  id: 'ANNOUNCEMENT' as const,
                  label: '📢 Ưu đãi & Tin tức',
                  desc: 'Sale, mã giảm, thông báo',
                },
                {
                  id: 'STORY' as const,
                  label: '📸 Hậu trường / Story',
                  desc: 'Quy trình may, đóng gói hàng',
                },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setType(item.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    type === item.id
                      ? 'border-accent bg-accent/5 ring-1 ring-accent'
                      : 'border-line hover:border-ink-soft/40 bg-white'
                  }`}
                >
                  <p className="font-bold text-xs text-ink">{item.label}</p>
                  <p className="text-[10px] text-ink-soft mt-0.5">{item.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Content Area */}
          <div>
            <label className="block text-xs font-semibold text-ink mb-1.5">
              Nội dung bài viết <span className="text-accent">*</span>
            </label>
            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Bạn muốn chia sẻ điều gì với khách hàng theo dõi hôm nay? (Ví dụ: Mẫu váy mới vừa về đến kho, chất liệu siêu mát, số lượng có hạn...)"
              className="w-full rounded-xl border border-line p-3 text-sm text-ink placeholder:text-ink-soft focus:border-accent focus:outline-hidden focus:ring-1 focus:ring-accent"
              required
            />
          </div>

          {/* Attach Product (especially when type is NEW_PRODUCT) */}
          <div>
            <label className="block text-xs font-semibold text-ink mb-1.5">
              Đính kèm sản phẩm gian hàng (Tùy chọn)
            </label>
            <select
              value={selectedProductId ?? ''}
              onChange={(e) =>
                setSelectedProductId(e.target.value ? Number(e.target.value) : undefined)
              }
              className="w-full rounded-xl border border-line bg-white p-2.5 text-xs text-ink focus:border-accent focus:outline-hidden"
            >
              <option value="">-- Không đính kèm sản phẩm --</option>
              {myProducts.map((prod) => {
                const name = pickName(prod.translations) || prod.sku;
                return (
                  <option key={prod.id} value={prod.id}>
                    {name} ({formatVND(prod.basePrice)})
                  </option>
                );
              })}
            </select>
          </div>

          {/* Image URLs */}
          <div>
            <label className="block text-xs font-semibold text-ink mb-1.5">
              Hình ảnh bài đăng (Tối đa 5 ảnh)
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="url"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="Dán đường dẫn ảnh (URL)..."
                className="flex-1 rounded-xl border border-line px-3 py-2 text-xs text-ink placeholder:text-ink-soft focus:border-accent focus:outline-hidden"
              />
              <button
                type="button"
                onClick={handleAddImage}
                className="rounded-xl border border-line bg-paper px-3 py-2 text-xs font-semibold text-ink hover:bg-paper-emit transition-colors"
              >
                Thêm ảnh
              </button>
            </div>

            {/* Image Preview List */}
            {images.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {images.map((img, idx) => (
                  <div
                    key={idx}
                    className="relative h-16 w-16 rounded-lg overflow-hidden border border-line group"
                  >
                    <img
                      src={img}
                      alt={`Preview ${idx}`}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      className="absolute inset-0 bg-ink/60 grid place-items-center text-white opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-line px-4 py-2 text-xs font-semibold text-ink hover:bg-paper transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={createPostMutation.isPending || !content.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-accent/90 disabled:opacity-50 transition-all active:scale-95"
            >
              {createPostMutation.isPending ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Đang đăng...</span>
                </>
              ) : (
                <span>Đăng bài ngay</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
