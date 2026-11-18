import { useState } from 'react';
import { toast } from 'sonner';
import {
  FileText,
  Sparkles,
  Tag,
  Star,
} from 'lucide-react';
import {
  generateProductContent,
  type AiEngine,
  type ProductContentResult
} from '@/features/assistant/api/assistant';
import { SubmitButton, ResultBlock, ResultSkeleton, EmptyResult } from '@/features/seller/components/ai/AiResult';
import { CopyButton, FormField, inputClass } from '@/features/seller/components/ai/AiFormFields';

// ═══════════════════════════════════════════════════════════════════
// TAB 1: Product Content
// ═══════════════════════════════════════════════════════════════════
export function ProductContentTab({ engine }: { engine: AiEngine }) {
  const [keywords, setKeywords] = useState("");
  const [category, setCategory] = useState("");
  const [targetPrice, setTargetPrice] = useState("");
  const [tone, setTone] = useState("professional");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ProductContentResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keywords.trim()) {
      toast.error("Vui lòng nhập từ khóa sản phẩm");
      return;
    }
    setLoading(true);
    try {
      const { data } = await generateProductContent({
        keywords: keywords.trim(),
        category: category || undefined,
        targetPrice: targetPrice ? Number(targetPrice) : undefined,
        tone,
        engine,
      });
      setResult(data);
      toast.success("Đã sinh nội dung sản phẩm thành công!");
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
          <div className="p-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-200">
            <FileText size={18} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-ink">Sinh nội dung sản phẩm</h2>
            <p className="text-xs text-ink-soft">
              Nhập từ khóa chính, AI sẽ tạo bài viết mô tả sản phẩm chuẩn SEO.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Từ khóa sản phẩm" required icon={Tag}>
            <input
              type="text"
              className={inputClass}
              placeholder="VD: Áo thun cotton unisex, kiểu dáng Hàn Quốc..."
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Danh mục sản phẩm">
              <input
                type="text"
                className={inputClass}
                placeholder="VD: Thời trang nam"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </FormField>

            <FormField label="Giá mục tiêu (VNĐ)">
              <input
                type="number"
                className={inputClass}
                placeholder="VD: 250000"
                value={targetPrice}
                onChange={(e) => setTargetPrice(e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Giọng văn bài viết">
            <select
              className={inputClass}
              value={tone}
              onChange={(e) => setTone(e.target.value)}
            >
              <option value="professional">Chuyên nghiệp &amp; Tin cậy</option>
              <option value="friendly">Thân thiện &amp; Gần gũi</option>
              <option value="luxury">Sang trọng &amp; Cao cấp (Luxury)</option>
              <option value="playful">Trẻ trung &amp; Sôi nổi</option>
            </select>
          </FormField>

          <SubmitButton loading={loading} label="Tạo bài viết với AI" />
        </form>
      </div>

      {/* Result Card */}
      <div className="rounded-2xl border border-line bg-white p-6 shadow-xs flex flex-col">
        <div className="flex items-center justify-between border-b border-line pb-4 mb-5">
          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-gold" />
            <h2 className="text-sm font-bold text-ink">Kết quả bài viết AI</h2>
          </div>
          {result && (
            <CopyButton
              text={`${result.title}\n\n${result.description}\n\nTags: ${result.tags.join(
                ", "
              )}`}
              label="Sao chép tất cả"
            />
          )}
        </div>

        {loading ? (
          <ResultSkeleton />
        ) : result ? (
          <div className="space-y-5 flex-1 overflow-y-auto">
            {/* Title */}
            <ResultBlock label="Tiêu đề sản phẩm (SEO Title)" text={result.title} />

            {/* Description */}
            <ResultBlock label="Mô tả chi tiết sản phẩm" text={result.description} />

            {/* Tags */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-soft">Tags gợi ý</span>
                <CopyButton text={result.tags.join(", ")} label="Copy Tags" />
              </div>
              <div className="flex flex-wrap gap-1.5 p-3 rounded-xl bg-stone-50 border border-line">
                {result.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-line px-2.5 py-1 text-xs font-semibold text-ink shadow-2xs"
                  >
                    <Tag size={11} className="text-accent" />
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Highlights */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-soft">Điểm nổi bật</span>
                <CopyButton text={result.highlights.join("\n")} />
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200/60 space-y-2">
                {result.highlights.map((h, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs font-medium text-ink">
                    <Star size={13} className="mt-0.5 shrink-0 text-amber-500 fill-amber-400" />
                    <span>{h}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <EmptyResult message="Nhập từ khóa và bấm 'Tạo bài viết với AI' để sinh tiêu đề &amp; mô tả." />
        )}
      </div>
    </div>
  );
}
