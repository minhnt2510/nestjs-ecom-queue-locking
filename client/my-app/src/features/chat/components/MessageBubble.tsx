import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import {
  Copy,
  ExternalLink,
  Loader2,
  Percent,
  ShoppingBag,
} from 'lucide-react';
import {
  cartControllerAddItem,
  getCartControllerGetCartQueryKey,
  productControllerFindById,
  type ChatControllerMessages200DataItem
} from '@/api/hooks';
import { imageUrl } from '@/utils/format';

export function Avatar({ name, avatar, className }: { name: string; avatar: string | null; className?: string }) {
  return avatar ? (
    <img src={imageUrl(avatar)} alt={name} className={clsx('rounded-full object-cover', className)} />
  ) : (
    <span
      className={clsx(
        'grid shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent',
        className,
      )}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

export function timeLabel(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const hm = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  return sameDay ? hm : d.toLocaleDateString('vi-VN');
}

export function lastMessagePreview(m: ChatControllerMessages200DataItem | null): string {
  if (!m) return 'Chưa có tin nhắn';
  if (m.content) return m.content;
  if (m.imageUrl) return '[Ảnh]';
  if (m.voucherCode) return '[Mã giảm giá]';
  if (m.productId) return '[Sản phẩm]';
  return '';
}

export function MessageBubble({
  message,
  mine,
  isSeller,
  activeProductId,
}: {
  message: ChatControllerMessages200DataItem;
  mine: boolean;
  isSeller: boolean;
  activeProductId?: number | null;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [addingToCart, setAddingToCart] = useState(false);

  const copyVoucher = async () => {
    if (!message.voucherCode) return;
    await navigator.clipboard.writeText(message.voucherCode);
    toast.success(`Đã sao chép mã ${message.voucherCode}`);
  };

  // Tự động thêm sản phẩm vào giỏ hàng và áp dụng voucher khi Buyer bấm Mua ngay
  const handleApplyVoucherAndBuyNow = async () => {
    if (!message.voucherCode) return;
    const prodId = message.productId || activeProductId;

    setAddingToCart(true);
    try {
      if (prodId) {
        // 1. Lấy thông tin sản phẩm và SKU mặc định
        const res = await productControllerFindById(prodId);
        const product = res.data;
        const targetSku = product.skus?.[0];

        if (targetSku) {
          // 2. Thêm SKU vào giỏ hàng trên server
          await cartControllerAddItem({
            skuId: targetSku.id,
            quantity: 1,
          });
          // 3. Làm mới cache giỏ hàng
          await queryClient.invalidateQueries({
            queryKey: getCartControllerGetCartQueryKey(),
          });
          toast.success('Đã thêm sản phẩm vào giỏ hàng và áp dụng mã voucher!');
        }
      }
    } catch (err) {
      console.error('Lỗi khi thêm sản phẩm vào giỏ hàng:', err);
    } finally {
      setAddingToCart(false);
      navigate(`/cart?voucher=${message.voucherCode}${prodId ? `&productId=${prodId}` : ''}`);
    }
  };

  return (
    <div className={clsx('flex flex-col', mine ? 'items-end' : 'items-start')}>
      <div
        className={clsx(
          'max-w-[85%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed shadow-sm sm:max-w-[75%]',
          message.voucherCode
            ? 'border border-emerald-300 bg-emerald-50/70 text-ink shadow-xs'
            : mine
            ? 'rounded-br-sm bg-accent text-white'
            : 'rounded-bl-sm bg-white text-ink border border-line',
        )}
      >
        {message.content && <p className="whitespace-pre-wrap break-words">{message.content}</p>}

        {message.imageUrl && (
          <img src={message.imageUrl} alt="Ảnh" className="mt-1 max-h-64 rounded-sm object-cover" />
        )}

        {/* Khối Thẻ Voucher Độc Quyền (kèm nút Mua ngay cho Buyer) */}
        {message.voucherCode && (
          <div className="mt-2.5 rounded-xl border border-emerald-300 bg-gradient-to-br from-white to-emerald-50/80 p-3 text-ink shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-emerald-100 pb-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                <Percent size={14} className="text-emerald-600" />
                Mã Giảm Giá Độc Quyền Chốt Deal
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                {isSeller ? 'Đã cấp cho khách' : 'Dành riêng cho bạn'}
              </span>
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="tnum rounded-md bg-emerald-100/80 px-2.5 py-1 text-sm font-extrabold tracking-wider text-emerald-950 border border-emerald-200">
                {message.voucherCode}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={copyVoucher}
                  className="flex items-center gap-1 rounded-md border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink-soft hover:bg-paper-emit transition-colors"
                  title="Sao chép mã"
                >
                  <Copy size={13} />
                  Sao chép
                </button>
                {/* CHỈ BUYER MỚI ĐƯỢC MUA HÀNG - SELLER KHÔNG ĐƯỢC MUA */}
                {!isSeller && (
                  <button
                    type="button"
                    disabled={addingToCart}
                    onClick={handleApplyVoucherAndBuyNow}
                    className="flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-95 transition-all disabled:opacity-50"
                  >
                    {addingToCart ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        Đang xử lý…
                      </>
                    ) : (
                      <>
                        <ShoppingBag size={13} />
                        Áp dụng & Mua ngay
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {message.productId && (
          <Link
            to={isSeller ? `/seller/products/${message.productId}/edit` : `/products/${message.productId}`}
            className={clsx(
              'mt-1.5 flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold transition-colors',
              mine
                ? 'border-white/50 hover:bg-white/10'
                : 'border-line text-accent hover:bg-accent-soft/50',
            )}
          >
            <ShoppingBag size={14} aria-hidden />
            <span>{isSeller ? `Quản lý sản phẩm #${message.productId}` : `Xem sản phẩm #${message.productId}`}</span>
            <ExternalLink size={12} className="ml-auto opacity-70" aria-hidden />
          </Link>
        )}

      </div>
      <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-ink-soft">
        <span>{timeLabel(message.createdAt)}</span>
        {mine && message.readAt && <span className="text-accent">Đã xem</span>}
      </div>
    </div>
  );
}
