import { useState } from 'react';
import { toast } from 'sonner';
import {
  Store,
  Sparkles,
  CheckCircle2
} from 'lucide-react';
import {
  generateShopDescription,
  type AiEngine,
  type ShopDescriptionResult,
} from '@/features/assistant/api/assistant';
import { SubmitButton, ResultBlock, ResultSkeleton, EmptyResult } from '@/features/seller/components/ai/AiResult';
import { CopyButton, FormField, inputClass, textareaClass } from '@/features/seller/components/ai/AiFormFields';
// ═══════════════════════════════════════════════════════════════════
// TAB 5: Shop Description
// ═══════════════════════════════════════════════════════════════════
export function ShopDescriptionTab({ engine }: { engine: AiEngine }) {
  const [shopName, setShopName] = useState("");
  const [categories, setCategories] = useState("");
  const [style, setStyle] = useState("");
  const [usp, setUsp] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ShopDescriptionResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) {
      toast.error("Vui lòng nhập tên gian hàng");
      return;
    }
    setLoading(true);
    try {
      const cats = categories
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
      const { data } = await generateShopDescription({
        shopName: shopName.trim(),
        categories: cats,
        style: style || undefined,
        usp: usp || undefined,
        engine,
      });
      setResult(data);
      toast.success("Đã sinh bộ nhận diện gian hàng thành công!");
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
          <div className="p-2 rounded-xl bg-purple-50 text-purple-600 border border-purple-200">
            <Store size={18} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-ink">Sinh bộ nhận diện gian hàng</h2>
            <p className="text-sm text-ink-soft">
              Tạo Slogan, bài viết giới thiệu thương hiệu &amp; chính sách uy tín cho shop.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Tên gian hàng" required icon={Store}>
            <input
              type="text"
              className={inputClass}
              placeholder="VD: L'Atelier Luxury Fashion"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
            />
          </FormField>

          <FormField label="Các ngành hàng chính">
            <input
              type="text"
              className={inputClass}
              placeholder="Nhập cách nhau bằng dấu phẩy: Thời trang, Phụ kiện..."
              value={categories}
              onChange={(e) => setCategories(e.target.value)}
            />
          </FormField>

          <FormField label="Phong cách thương hiệu">
            <input
              type="text"
              className={inputClass}
              placeholder="VD: Sang trọng, Tối giản, Hàn Quốc..."
              value={style}
              onChange={(e) => setStyle(e.target.value)}
            />
          </FormField>

          <FormField label="Điểm khác biệt độc đáo (USP)">
            <textarea
              className={textareaClass}
              rows={2}
              placeholder="VD: Cam kết hàng chính hãng 100%, Đổi trả trong 30 ngày..."
              value={usp}
              onChange={(e) => setUsp(e.target.value)}
            />
          </FormField>

          <SubmitButton loading={loading} label="Tạo mô tả thương hiệu" />
        </form>
      </div>

      {/* Result Card */}
      <div className="rounded-2xl border border-line bg-white p-6 shadow-xs flex flex-col">
        <div className="flex items-center justify-between border-b border-line pb-4 mb-5">
          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-purple-500" />
            <h2 className="text-sm font-bold text-ink">Bộ mô tả thương hiệu AI</h2>
          </div>
          {result && <CopyButton text={`${result.tagline}\n\n${result.description}`} label="Sao chép tất cả" />}
        </div>

        {loading ? (
          <ResultSkeleton />
        ) : result ? (
          <div className="space-y-5 flex-1 overflow-y-auto">
            {/* Tagline / Slogan Hero */}
            <div className="rounded-2xl bg-stone-900 p-5 text-center text-white shadow-xs">
              <span className="text-[11px] uppercase font-bold text-gold tracking-wider">
                Slogan đại diện Shop
              </span>
              <p className="font-serif text-lg font-bold italic text-gold-soft mt-1">
                "{result.tagline}"
              </p>
            </div>

            {/* Description */}
            <ResultBlock label="Giới thiệu thương hiệu" text={result.description} />

            {/* Policies */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-ink-soft">Chính sách cam kết</span>
                <CopyButton text={result.policies.join("\n")} />
              </div>
              <div className="space-y-1.5 p-3 rounded-xl bg-stone-50 border border-line">
                {result.policies.map((p, i) => (
                  <div key={i} className="flex items-start gap-2 text-sm text-ink font-medium">
                    <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-emerald-600" />
                    <span>{p}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <EmptyResult message="Nhập tên gian hàng để nhận bộ Slogan &amp; bài viết giới thiệu." />
        )}
      </div>
    </div>
  );
}
