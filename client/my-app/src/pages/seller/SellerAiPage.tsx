import { useState, useCallback } from 'react';
import clsx from 'clsx';
import { toast } from 'sonner';
import {
  Check,
  Clipboard,
  FileText,
  DollarSign,
  MessageSquare,
  Activity,
  Store,
  Sparkles,
  Loader2,
  ArrowRight,
  AlertTriangle,
  TrendingUp,
  Tag,
  Star,
  Zap,
} from 'lucide-react';
import {
  generateProductContent,
  suggestPrice,
  generateChatReply,
  getBusinessInsights,
  generateShopDescription,
  type AiEngine,
  type ProductContentResult,
  type PriceSuggestionResult,
  type ChatReplyResult,
  type BusinessInsightsResult,
  type ShopDescriptionResult,
} from '../../api/ai';
import { formatVND } from '../../lib/format';

// ─── Tab definitions ────────────────────────────────────────────────

const TABS = [
  { id: 'product', label: 'Nội dung sản phẩm', icon: FileText, emoji: '📝' },
  { id: 'price', label: 'Gợi ý giá', icon: DollarSign, emoji: '💰' },
  { id: 'chat', label: 'Trả lời chat', icon: MessageSquare, emoji: '💬' },
  { id: 'insights', label: 'Sức khỏe Shop', icon: Activity, emoji: '📊' },
  { id: 'shop', label: 'Mô tả gian hàng', icon: Store, emoji: '🏪' },
] as const;

type TabId = (typeof TABS)[number]['id'];

// ─── Copy helper ────────────────────────────────────────────────────

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const copy = useCallback(() => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      toast.success('Đã sao chép!');
      setTimeout(() => setCopied(false), 2000);
    });
  }, [text]);

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[11px] font-medium text-ink-soft transition-colors hover:bg-paper-emit hover:text-ink"
      title="Sao chép"
    >
      {copied ? <Check size={12} className="text-emerald-600" /> : <Clipboard size={12} />}
      {copied ? 'Đã chép' : 'Sao chép'}
    </button>
  );
}

// ─── Form field helpers ─────────────────────────────────────────────

function FormField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-ink">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  'w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm text-ink placeholder:text-ink-soft/60 outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/20';
const textareaClass = `${inputClass} resize-none`;

// ─── Main Component ─────────────────────────────────────────────────

export function SellerAiPage() {
  const [activeTab, setActiveTab] = useState<TabId>('product');
  const [engine, setEngine] = useState<AiEngine>('groq');

  return (
    <div className="space-y-6">
      {/* ═══ AI Header ═══ */}
      <div className="relative overflow-hidden rounded-xl bg-ink px-6 py-6 text-paper border-b-2 border-gold shadow-sm">
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-white/10 border border-gold/30 backdrop-blur-sm">
              <Sparkles size={22} className="text-gold" aria-hidden />
            </span>
            <div>
              <h1 className="font-display text-xl font-bold leading-tight text-paper">
                Trợ lý AI cho Người bán sàn<span className="text-gold">.</span>
              </h1>
              <p className="mt-0.5 text-xs text-stone-300">
                Tạo nội dung chuẩn SEO, tối ưu giá bán, phản hồi tin nhắn &amp; đánh giá sức khỏe gian hàng
              </p>
            </div>
          </div>

          {/* Dual-Engine AI Selector */}
          <div className="flex items-center gap-1.5 bg-black/35 backdrop-blur-md rounded-xl p-1 border border-white/15 self-start md:self-auto">
            <span className="text-[11px] font-semibold text-stone-300 pl-2 pr-1">Mô hình:</span>
            <button
              type="button"
              onClick={() => setEngine('groq')}
              className={clsx(
                'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all',
                engine === 'groq'
                  ? 'bg-gold text-ink font-bold shadow-sm'
                  : 'text-stone-300 hover:text-white hover:bg-white/10',
              )}
              title="Groq Llama 3.3 - Tốc độ phản hồi cực nhanh ~500 tokens/s"
            >
              <Zap size={13} />
              Groq Siêu tốc
            </button>
            <button
              type="button"
              onClick={() => setEngine('openai')}
              className={clsx(
                'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all',
                engine === 'openai'
                  ? 'bg-accent text-white font-bold shadow-sm'
                  : 'text-stone-300 hover:text-white hover:bg-white/10',
              )}
              title="OpenAI GPT-4o-mini - Phân tích cấu trúc sâu sắc"
            >
              <Sparkles size={13} />
              OpenAI GPT-4o
            </button>
          </div>
        </div>
      </div>

      {/* ═══ Tab Navigation ═══ */}
      <div className="flex gap-1 overflow-x-auto rounded-lg border border-line bg-paper-emit p-1">
        {TABS.map(({ id, label, icon: Icon, emoji }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={clsx(
              'flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-2.5 text-xs font-semibold transition-all',
              activeTab === id
                ? 'bg-white text-accent shadow-sm'
                : 'text-ink-soft hover:bg-white/60 hover:text-ink',
            )}
          >
            <span className="text-base" aria-hidden>{emoji}</span>
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      {/* ═══ Tab Content ═══ */}
      <div className="min-h-[400px]">
        {activeTab === 'product' && <ProductContentTab engine={engine} />}
        {activeTab === 'price' && <PriceSuggestionTab engine={engine} />}
        {activeTab === 'chat' && <ChatReplyTab engine={engine} />}
        {activeTab === 'insights' && <BusinessInsightsTab />}
        {activeTab === 'shop' && <ShopDescriptionTab engine={engine} />}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// TAB 1: Product Content
// ═══════════════════════════════════════════════════════════════════

function ProductContentTab({ engine }: { engine: AiEngine }) {
  const [keywords, setKeywords] = useState('');
  const [category, setCategory] = useState('');
  const [targetPrice, setTargetPrice] = useState('');
  const [tone, setTone] = useState('professional');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ProductContentResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keywords.trim()) {
      toast.error('Vui lòng nhập từ khóa sản phẩm');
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
      toast.success('Đã sinh nội dung sản phẩm thành công!');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Có lỗi xảy ra, vui lòng thử lại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Form */}
      <div className="rounded-xl border border-line bg-white p-5 shadow-xs">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
          <FileText size={16} className="text-accent" aria-hidden />
          Sinh nội dung sản phẩm
        </h2>
        <p className="mt-1 text-xs text-ink-soft">
          Nhập từ khóa để AI tạo tiêu đề, mô tả, tags và điểm nổi bật.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <FormField label="Từ khóa sản phẩm" required>
            <input
              type="text"
              className={inputClass}
              placeholder="VD: áo thun cotton unisex, phong cách Hàn Quốc..."
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
            />
          </FormField>

          <FormField label="Danh mục">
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

          <FormField label="Giọng văn">
            <select
              className={inputClass}
              value={tone}
              onChange={(e) => setTone(e.target.value)}
            >
              <option value="professional">Chuyên nghiệp</option>
              <option value="friendly">Thân thiện</option>
              <option value="luxury">Sang trọng</option>
              <option value="playful">Trẻ trung / Vui nhộn</option>
            </select>
          </FormField>

          <SubmitButton loading={loading} label="Sinh nội dung" />
        </form>
      </div>

      {/* Result */}
      <div className="rounded-xl border border-line bg-white p-5 shadow-xs">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
          <Sparkles size={16} className="text-gold" aria-hidden />
          Kết quả AI
        </h2>

        {loading ? (
          <ResultSkeleton />
        ) : result ? (
          <div className="mt-4 space-y-5">
            {/* Title */}
            <ResultBlock label="Tiêu đề sản phẩm" text={result.title} />

            {/* Description */}
            <ResultBlock label="Mô tả chi tiết" text={result.description} />

            {/* Tags */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-soft">Tags gợi ý</span>
                <CopyButton text={result.tags.join(', ')} />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {result.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full bg-paper-emit border border-line px-2.5 py-1 text-[11px] font-medium text-ink"
                  >
                    <Tag size={10} aria-hidden />
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Highlights */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-soft">Điểm nổi bật</span>
                <CopyButton text={result.highlights.join('\n')} />
              </div>
              <ul className="mt-2 space-y-1.5">
                {result.highlights.map((h, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-xs text-ink"
                  >
                    <Star size={12} className="mt-0.5 shrink-0 text-amber-500" aria-hidden />
                    {h}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <EmptyResult />
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// TAB 2: Price Suggestion
// ═══════════════════════════════════════════════════════════════════

function PriceSuggestionTab({ engine }: { engine: AiEngine }) {
  const [productName, setProductName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [targetMargin, setTargetMargin] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PriceSuggestionResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim()) {
      toast.error('Vui lòng nhập tên sản phẩm');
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
      toast.success('Đã phân tích giá thành công!');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Có lỗi xảy ra, vui lòng thử lại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Form */}
      <div className="rounded-xl border border-line bg-white p-5 shadow-xs">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
          <DollarSign size={16} className="text-emerald-600" aria-hidden />
          Gợi ý giá bán
        </h2>
        <p className="mt-1 text-xs text-ink-soft">
          AI phân tích thị trường và đề xuất mức giá tối ưu cho sản phẩm.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <FormField label="Tên sản phẩm" required>
            <input
              type="text"
              className={inputClass}
              placeholder="VD: Áo khoác gió 2 lớp chống nước"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
            />
          </FormField>

          <FormField label="ID danh mục">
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

          <FormField label="Biên lợi nhuận mục tiêu (%)">
            <input
              type="number"
              className={inputClass}
              placeholder="VD: 30"
              value={targetMargin}
              onChange={(e) => setTargetMargin(e.target.value)}
            />
          </FormField>

          <SubmitButton loading={loading} label="Phân tích giá" />
        </form>
      </div>

      {/* Result */}
      <div className="rounded-xl border border-line bg-white p-5 shadow-xs">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
          <Sparkles size={16} className="text-amber-500" aria-hidden />
          Kết quả AI
        </h2>

        {loading ? (
          <ResultSkeleton />
        ) : result ? (
          <div className="mt-4 space-y-5">
            {/* Recommended Price */}
            <div className="rounded-lg bg-gradient-to-r from-emerald-50 to-teal-50 p-4 text-center">
              <span className="text-xs font-semibold text-emerald-700">Giá đề xuất</span>
              <p className="tnum mt-1 text-3xl font-extrabold text-emerald-700">
                {formatVND(result.recommendedPrice)}
              </p>
            </div>

            {/* Market Range */}
            <div className="rounded-lg border border-line p-4">
              <span className="text-xs font-semibold text-ink-soft">Khoảng giá thị trường</span>
              <div className="mt-2 flex items-center justify-between gap-3">
                <div className="text-center">
                  <p className="text-[11px] text-ink-soft">Thấp nhất</p>
                  <p className="tnum text-sm font-bold text-ink">{formatVND(result.marketRange.min)}</p>
                </div>
                <div className="h-0.5 flex-1 rounded bg-gradient-to-r from-red-300 via-amber-300 to-emerald-300" />
                <div className="text-center">
                  <p className="text-[11px] text-ink-soft">Cao nhất</p>
                  <p className="tnum text-sm font-bold text-ink">{formatVND(result.marketRange.max)}</p>
                </div>
              </div>
            </div>

            {/* Reasoning */}
            <ResultBlock label="Phân tích chi tiết" text={result.reasoning} />
          </div>
        ) : (
          <EmptyResult />
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// TAB 3: Chat Reply
// ═══════════════════════════════════════════════════════════════════

function ChatReplyTab({ engine }: { engine: AiEngine }) {
  const [customerMessage, setCustomerMessage] = useState('');
  const [conversationContext, setConversationContext] = useState('');
  const [productId, setProductId] = useState('');
  const [tone, setTone] = useState('friendly');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ChatReplyResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerMessage.trim()) {
      toast.error('Vui lòng nhập tin nhắn của khách hàng');
      return;
    }
    setLoading(true);
    try {
      const { data } = await generateChatReply({
        customerMessage: customerMessage.trim(),
        conversationContext: conversationContext || undefined,
        productId: productId ? Number(productId) : undefined,
        tone,
        engine,
      });
      setResult(data);
      toast.success('Đã soạn tin trả lời thành công!');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Có lỗi xảy ra, vui lòng thử lại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Form */}
      <div className="rounded-xl border border-line bg-white p-5 shadow-xs">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
          <MessageSquare size={16} className="text-accent" aria-hidden />
          Soạn tin trả lời khách
        </h2>
        <p className="mt-1 text-xs text-ink-soft">
          Dán tin nhắn của khách, AI sẽ gợi ý câu trả lời phù hợp.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <FormField label="Tin nhắn của khách hàng" required>
            <textarea
              className={textareaClass}
              rows={3}
              placeholder='VD: "Cho mình hỏi sản phẩm này còn hàng không ạ?"'
              value={customerMessage}
              onChange={(e) => setCustomerMessage(e.target.value)}
            />
          </FormField>

          <FormField label="Ngữ cảnh hội thoại">
            <textarea
              className={textareaClass}
              rows={2}
              placeholder="Tóm tắt nội dung trước đó (nếu có)..."
              value={conversationContext}
              onChange={(e) => setConversationContext(e.target.value)}
            />
          </FormField>

          <FormField label="ID sản phẩm liên quan">
            <input
              type="number"
              className={inputClass}
              placeholder="VD: 42"
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
            />
          </FormField>

          <FormField label="Giọng văn trả lời">
            <select
              className={inputClass}
              value={tone}
              onChange={(e) => setTone(e.target.value)}
            >
              <option value="friendly">Thân thiện</option>
              <option value="professional">Chuyên nghiệp</option>
              <option value="concise">Ngắn gọn</option>
              <option value="enthusiastic">Nhiệt tình</option>
            </select>
          </FormField>

          <SubmitButton loading={loading} label="Soạn tin trả lời" />
        </form>
      </div>

      {/* Result */}
      <div className="rounded-xl border border-line bg-white p-5 shadow-xs">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
          <Sparkles size={16} className="text-gold" aria-hidden />
          Kết quả AI
        </h2>

        {loading ? (
          <ResultSkeleton />
        ) : result ? (
          <div className="mt-4 space-y-5">
            {/* Reply */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-soft">Tin nhắn gợi ý</span>
                <CopyButton text={result.suggestedReply} />
              </div>
              <div className="mt-2 rounded-lg border border-line bg-paper-emit p-4">
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
                  {result.suggestedReply}
                </p>
              </div>
            </div>

            {/* Stock Status */}
            {result.stockStatus && (
              <div className="rounded-lg border border-line p-3">
                <span className="text-xs font-semibold text-ink-soft">Tình trạng kho</span>
                <p className="mt-1 text-sm text-ink">{result.stockStatus}</p>
              </div>
            )}
          </div>
        ) : (
          <EmptyResult />
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// TAB 4: Business Insights
// ═══════════════════════════════════════════════════════════════════

function BusinessInsightsTab() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BusinessInsightsResult | null>(null);

  const handleFetch = async () => {
    setLoading(true);
    try {
      const { data } = await getBusinessInsights();
      setResult(data);
      toast.success('Đã phân tích xong sức khỏe kinh doanh!');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Có lỗi xảy ra, vui lòng thử lại');
    } finally {
      setLoading(false);
    }
  };

  const scoreColor =
    (result?.healthScore ?? 0) >= 80
      ? 'text-emerald-600'
      : (result?.healthScore ?? 0) >= 50
        ? 'text-amber-600'
        : 'text-red-600';

  const scoreBg =
    (result?.healthScore ?? 0) >= 80
      ? 'from-emerald-50 to-teal-50'
      : (result?.healthScore ?? 0) >= 50
        ? 'from-amber-50 to-yellow-50'
        : 'from-red-50 to-rose-50';

  const priorityBadge = (p: string) => {
    switch (p) {
      case 'high':
        return 'bg-red-100 text-red-700';
      case 'medium':
        return 'bg-amber-100 text-amber-700';
      default:
        return 'bg-blue-100 text-blue-700';
    }
  };

  const priorityLabel = (p: string) => {
    switch (p) {
      case 'high':
        return 'Cao';
      case 'medium':
        return 'Trung bình';
      default:
        return 'Thấp';
    }
  };

  return (
    <div className="space-y-6">
      {/* Action */}
      <div className="flex flex-col items-center gap-4 rounded-xl border border-line bg-white p-8 text-center shadow-xs sm:flex-row sm:text-left">
        <div className="grid size-12 place-items-center rounded-xl border border-accent/20 bg-accent-soft text-accent">
          <Activity size={24} aria-hidden />
        </div>
        <div className="flex-1">
          <h2 className="text-sm font-bold text-ink">Phân tích sức khỏe kinh doanh</h2>
          <p className="mt-0.5 text-xs text-ink-soft">
            AI sẽ đánh giá toàn diện hoạt động bán hàng và đưa ra khuyến nghị cải thiện.
          </p>
        </div>
        <button
          type="button"
          onClick={handleFetch}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-bold text-white shadow-xs transition-all hover:bg-accent-strong active:scale-[0.99] disabled:opacity-60"
        >
          {loading ? (
            <Loader2 size={16} className="animate-spin" aria-hidden />
          ) : (
            <TrendingUp size={16} aria-hidden />
          )}
          {loading ? 'Đang phân tích…' : 'Phân tích ngay'}
        </button>
      </div>

      {loading && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="animate-pulse rounded-xl border border-line bg-white p-5">
              <div className="h-4 w-24 rounded bg-paper-emit" />
              <div className="mt-3 h-8 w-16 rounded bg-paper-emit" />
              <div className="mt-3 space-y-2">
                <div className="h-3 w-full rounded bg-paper-emit" />
                <div className="h-3 w-3/4 rounded bg-paper-emit" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && result && (
        <>
          {/* Health Score */}
          <div className={clsx('rounded-xl bg-gradient-to-r p-6 text-center', scoreBg)}>
            <span className="text-xs font-semibold text-ink-soft">Điểm sức khỏe kinh doanh</span>
            <p className={clsx('tnum mt-1 text-5xl font-extrabold', scoreColor)}>
              {result.healthScore}
              <span className="text-lg font-normal text-ink-soft"> / 100</span>
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Findings */}
            <div className="rounded-xl border border-line bg-white p-5 shadow-xs">
              <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                <AlertTriangle size={14} className="text-amber-500" aria-hidden />
                Phát hiện chính
              </h3>
              <div className="mt-4 space-y-3">
                {result.findings.map((f, i) => (
                  <div key={i} className="rounded-lg border border-line p-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={clsx(
                          'rounded-full px-2 py-0.5 text-[10px] font-bold',
                          priorityBadge(f.priority),
                        )}
                      >
                        {priorityLabel(f.priority)}
                      </span>
                      <span className="text-xs font-bold text-ink">{f.title}</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{f.detail}</p>
                  </div>
                ))}
                {result.findings.length === 0 && (
                  <p className="py-4 text-center text-xs text-ink-soft">
                    Không có phát hiện bất thường 🎉
                  </p>
                )}
              </div>
            </div>

            {/* Recommendations */}
            <div className="rounded-xl border border-line bg-white p-5 shadow-xs">
              <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                <Sparkles size={14} className="text-gold" aria-hidden />
                Khuyến nghị cải thiện
              </h3>
              <ul className="mt-4 space-y-2.5">
                {result.recommendations.map((r, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-xs text-ink">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-[10px] font-bold text-accent">
                      {i + 1}
                    </span>
                    {r}
                  </li>
                ))}
                {result.recommendations.length === 0 && (
                  <p className="py-4 text-center text-xs text-ink-soft">
                    Chưa có khuyến nghị nào.
                  </p>
                )}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// TAB 5: Shop Description
// ═══════════════════════════════════════════════════════════════════

function ShopDescriptionTab({ engine }: { engine: AiEngine }) {
  const [shopName, setShopName] = useState('');
  const [categories, setCategories] = useState('');
  const [style, setStyle] = useState('');
  const [usp, setUsp] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ShopDescriptionResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) {
      toast.error('Vui lòng nhập tên gian hàng');
      return;
    }
    setLoading(true);
    try {
      const cats = categories
        .split(',')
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
      toast.success('Đã sinh mô tả gian hàng thành công!');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Có lỗi xảy ra, vui lòng thử lại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Form */}
      <div className="rounded-xl border border-line bg-white p-5 shadow-xs">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
          <Store size={16} className="text-accent" aria-hidden />
          Sinh mô tả gian hàng
        </h2>
        <p className="mt-1 text-xs text-ink-soft">
          AI sẽ tạo mô tả, slogan và chính sách chuyên nghiệp cho shop.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <FormField label="Tên gian hàng" required>
            <input
              type="text"
              className={inputClass}
              placeholder="VD: Cửa hàng thời trang ABC"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
            />
          </FormField>

          <FormField label="Danh mục kinh doanh">
            <input
              type="text"
              className={inputClass}
              placeholder="Nhập cách nhau bằng dấu phẩy: Thời trang, Phụ kiện, Giày dép"
              value={categories}
              onChange={(e) => setCategories(e.target.value)}
            />
          </FormField>

          <FormField label="Phong cách thương hiệu">
            <input
              type="text"
              className={inputClass}
              placeholder="VD: Tối giản, Hàn Quốc, Streetwear..."
              value={style}
              onChange={(e) => setStyle(e.target.value)}
            />
          </FormField>

          <FormField label="Điểm bán hàng độc đáo (USP)">
            <textarea
              className={textareaClass}
              rows={2}
              placeholder="VD: Hàng nhập khẩu chính hãng, cam kết đổi trả 30 ngày..."
              value={usp}
              onChange={(e) => setUsp(e.target.value)}
            />
          </FormField>

          <SubmitButton loading={loading} label="Sinh mô tả" />
        </form>
      </div>

      {/* Result */}
      <div className="rounded-xl border border-line bg-white p-5 shadow-xs">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
          <Sparkles size={16} className="text-gold" aria-hidden />
          Kết quả AI
        </h2>

        {loading ? (
          <ResultSkeleton />
        ) : result ? (
          <div className="mt-4 space-y-5">
            {/* Tagline */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-soft">Slogan gian hàng</span>
                <CopyButton text={result.tagline} />
              </div>
              <div className="mt-2 rounded-lg border border-line bg-paper-emit p-4 text-center">
                <p className="font-serif text-base font-bold italic text-ink">
                  "{result.tagline}"
                </p>
              </div>
            </div>

            {/* Description */}
            <ResultBlock label="Mô tả gian hàng" text={result.description} />

            {/* Policies */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-soft">Chính sách gợi ý</span>
                <CopyButton text={result.policies.join('\n')} />
              </div>
              <ul className="mt-2 space-y-1.5">
                {result.policies.map((p, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-xs text-ink"
                  >
                    <Check size={12} className="mt-0.5 shrink-0 text-emerald-500" aria-hidden />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <EmptyResult />
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// Shared Sub-components
// ═══════════════════════════════════════════════════════════════════

function SubmitButton({ loading, label }: { loading: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-all hover:bg-accent-strong active:scale-[0.99] disabled:opacity-60"
    >
      {loading ? (
        <Loader2 size={16} className="animate-spin" aria-hidden />
      ) : (
        <ArrowRight size={16} aria-hidden />
      )}
      {loading ? 'Đang xử lý…' : label}
    </button>
  );
}

function ResultBlock({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-ink-soft">{label}</span>
        <CopyButton text={text} />
      </div>
      <div className="mt-2 rounded-lg border border-line bg-paper-emit p-3">
        <p className="whitespace-pre-wrap text-xs leading-relaxed text-ink">{text}</p>
      </div>
    </div>
  );
}

function ResultSkeleton() {
  return (
    <div className="mt-4 space-y-4">
      {[0, 1, 2].map((i) => (
        <div key={i} className="animate-pulse space-y-2">
          <div className="h-3 w-24 rounded bg-paper-emit" />
          <div className="rounded-lg border border-line bg-paper-emit p-4">
            <div className="space-y-2">
              <div className="h-3 w-full rounded bg-white/60" />
              <div className="h-3 w-5/6 rounded bg-white/60" />
              <div className="h-3 w-2/3 rounded bg-white/60" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyResult() {
  return (
    <div className="mt-8 flex flex-col items-center gap-3 py-8 text-center">
      <span className="grid size-12 place-items-center rounded-xl bg-paper-emit">
        <Sparkles size={20} className="text-ink-soft/40" aria-hidden />
      </span>
      <p className="text-xs text-ink-soft">
        Kết quả AI sẽ hiển thị tại đây sau khi bạn gửi yêu cầu.
      </p>
    </div>
  );
}
