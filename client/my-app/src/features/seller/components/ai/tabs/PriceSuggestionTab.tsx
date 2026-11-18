import { useState } from 'react';
import { toast } from 'sonner';
import {
  DollarSign,
  Sparkles,
  Tag
} from 'lucide-react';
import {
  suggestPrice,
  type AiEngine,
  type PriceSuggestionResult
} from '@/features/assistant/api/assistant';
import { formatVND } from '@/utils/format';
import { SubmitButton, ResultBlock, ResultSkeleton, EmptyResult } from '@/features/seller/components/ai/AiResult';
import { FormField, inputClass } from '@/features/seller/components/ai/AiFormFields';
// ═══════════════════════════════════════════════════════════════════
// TAB 2: Price Suggestion
// ═══════════════════════════════════════════════════════════════════
export function PriceSuggestionTab({ engine }: { engine: AiEngine }) {
  const [productName, setProductName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [targetMargin, setTargetMargin] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PriceSuggestionResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim()) {
      toast.error("Vui lòng nhập tên sản phẩm");
      return;
    }
    setLoading(true);
    try {
      const { data } = await suggestPrice({
        productName: productName.trim(),
        categoryId: categoryId ? Number(categoryId) : undefined,
        costPrice: costPrice ? Number(costPrice) : undefined,
        targetMargin: targetMargin ? Number(targetMargin) : undefined,
        engine,
      });
      setResult(data);
      toast.success("Đã phân tích chiến lược giá thành công!");
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "Có lỗi xảy ra, vui lòng thử lại"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Form Card */}
      <div className="rounded-2xl border border-line bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2.5 border-b border-line pb-4 mb-5">
          <div className="p-2 rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
            <DollarSign size={18} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-ink">Gợi ý giá bán tối ưu</h2>
            <p className="text-xs text-ink-soft">
              Phân tích biên lợi nhuận &amp; mặt bằng giá đối thủ cạnh tranh trên sàn.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Tên sản phẩm" required icon={Tag}>
            <input
              type="text"
              className={inputClass}
              placeholder="VD: Áo khoác gió 2 lớp chống nước"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="ID Danh mục">
              <input
                type="number"
                className={inputClass}
                placeholder="VD: 5"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              />
            </FormField>

            <FormField label="Giá vốn (VNĐ)">
              <input
                type="number"
                className={inputClass}
                placeholder="VD: 150000"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
              />
            </FormField>

            <FormField label="Lợi nhuận (%)">
              <input
                type="number"
                className={inputClass}
                placeholder="VD: 30"
                value={targetMargin}
                onChange={(e) => setTargetMargin(e.target.value)}
              />
            </FormField>
          </div>

          <SubmitButton loading={loading} label="Phân tích &amp; Đề xuất giá" />
        </form>
      </div>

      {/* Result Card */}
      <div className="rounded-2xl border border-line bg-white p-6 shadow-xs flex flex-col">
        <div className="flex items-center gap-2 border-b border-line pb-4 mb-5">
          <Sparkles size={18} className="text-amber-500" />
          <h2 className="text-sm font-bold text-ink">Chiến lược định giá AI</h2>
        </div>

        {loading ? (
          <ResultSkeleton />
        ) : result ? (
          <div className="space-y-5 flex-1 overflow-y-auto">
            {/* Recommended Price Hero Badge */}
            <div className="rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-700 to-emerald-800 p-6 text-center text-white shadow-md">
              <span className="text-xs font-semibold text-emerald-100 uppercase tracking-wider">
                Mức giá tối ưu đề xuất
              </span>
              <p className="tnum mt-1 text-4xl font-extrabold tracking-tight">
                {formatVND(result.recommendedPrice)}
              </p>
              <p className="text-[11px] text-emerald-100/80 mt-1">
                Đã tối ưu cạnh tranh &amp; bảo toàn biên lợi nhuận
              </p>
            </div>

            {/* Market Range Bar */}
            <div className="rounded-xl border border-line bg-stone-50 p-4">
              <span className="text-xs font-bold text-ink">Khoảng giá thị trường hiện tại</span>
              <div className="mt-3 flex items-center justify-between gap-3">
                <div className="text-center">
                  <p className="text-[10px] uppercase font-semibold text-ink-soft">Thấp nhất</p>
                  <p className="tnum text-xs font-bold text-ink">
                    {formatVND(result.marketRange.min)}
                  </p>
                </div>
                <div className="h-2 flex-1 rounded-full bg-gradient-to-r from-rose-300 via-amber-300 to-emerald-400 relative">
                  <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-3.5 w-3.5 rounded-full bg-white border-2 border-emerald-600 shadow-xs" />
                </div>
                <div className="text-center">
                  <p className="text-[10px] uppercase font-semibold text-ink-soft">Cao nhất</p>
                  <p className="tnum text-xs font-bold text-ink">
                    {formatVND(result.marketRange.max)}
                  </p>
                </div>
              </div>
            </div>

            {/* Reasoning */}
            <ResultBlock label="Phân tích luận điểm định giá" text={result.reasoning} />
          </div>
        ) : (
          <EmptyResult message="Nhập tên sản phẩm &amp; giá vốn để nhận phân tích mức giá tối ưu." />
        )}
      </div>
    </div>
  );
}
