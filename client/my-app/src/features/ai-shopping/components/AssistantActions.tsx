import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Check, GitCompareArrows, ShoppingCart, Ticket } from 'lucide-react';
import { ProductImage } from '@/components/common/ProductImage';
import { useCart } from '@/features/checkout/hooks/useCart';
import { formatVND } from '@/utils/format';

export type AssistantAction =
  | { type: 'add_to_cart'; productId: number; skuId: number; name: string; skuLabel: string; price: number; image: string | null }
  | { type: 'save_voucher'; code: string; discount: string; description: string }
  | { type: 'compare'; productIds: number[] };

/**
 * Thẻ hành động trợ lý đề xuất. Trợ lý không tự thao tác: người mua bấm nút xác nhận
 * thì mới thêm vào giỏ (qua API giỏ hàng như bình thường), lưu mã hoặc mở trang so sánh.
 */
export function AssistantActions({ actions, onNavigate }: { actions: AssistantAction[]; onNavigate?: () => void }) {
  const { addItem, isPending } = useCart();
  const navigate = useNavigate();
  const [done, setDone] = useState<Set<string>>(new Set());
  const mark = (k: string) => setDone((d) => new Set(d).add(k));
  if (!actions.length) return null;

  return (
    <div className="mt-2 space-y-2 border-t border-line pt-2">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-soft">Trợ lý đề xuất · bấm để xác nhận</p>
      {actions.map((a) => {
        if (a.type === 'add_to_cart') {
          const key = `cart-${a.skuId}`;
          return (
            <div key={key} className="flex items-center gap-2.5 rounded-lg border border-line bg-white p-2">
              <ProductImage src={a.image ?? undefined} alt={a.name} className="h-11 w-11 shrink-0 rounded object-cover" />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-1 text-xs font-semibold text-ink">{a.name}</p>
                <p className="text-[11px] text-ink-soft">
                  {a.skuLabel} · <span className="font-bold text-accent">{formatVND(a.price)}</span>
                </p>
              </div>
              <button
                type="button"
                disabled={done.has(key) || isPending}
                onClick={() => {
                  addItem({ skuId: a.skuId, quantity: 1 });
                  mark(key);
                }}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-accent px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-accent-strong disabled:cursor-default disabled:bg-success"
              >
                {done.has(key) ? <Check size={12} /> : <ShoppingCart size={12} />}
                {done.has(key) ? 'Đã thêm' : 'Thêm vào giỏ'}
              </button>
            </div>
          );
        }
        if (a.type === 'save_voucher') {
          const key = `v-${a.code}`;
          return (
            <div key={key} className="flex items-center gap-2.5 rounded-lg border border-dashed border-gold bg-gold-soft/60 p-2">
              <Ticket size={18} className="shrink-0 text-gold-strong" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-ink">
                  {a.code} <span className="font-semibold text-accent">−{a.discount}</span>
                </p>
                <p className="line-clamp-1 text-[11px] text-ink-soft">{a.description}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(a.code);
                  } catch {
                    /* trình duyệt chặn clipboard */
                  }
                  mark(key);
                  toast.success(`Đã lưu mã ${a.code}, nhập ở bước thanh toán nhé`);
                }}
                className="shrink-0 cursor-pointer rounded-full border border-ink px-2.5 py-1.5 text-[11px] font-bold text-ink hover:bg-ink hover:text-white"
              >
                {done.has(key) ? 'Đã lưu' : 'Lưu mã'}
              </button>
            </div>
          );
        }
        return (
          <button
            key="compare"
            type="button"
            onClick={() => {
              onNavigate?.();
              navigate(`/compare?ids=${a.productIds.join(',')}`);
            }}
            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-ink bg-white p-2 text-xs font-bold text-ink hover:bg-ink hover:text-white"
          >
            <GitCompareArrows size={13} aria-hidden /> So sánh {a.productIds.length} sản phẩm này
          </button>
        );
      })}
    </div>
  );
}
