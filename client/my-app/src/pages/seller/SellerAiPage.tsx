import { useState, useCallback } from "react";
import clsx from "clsx";
import { toast } from "sonner";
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
  Bot,
  Copy,
  CheckCircle2,
  HelpCircle,
  Cpu,
} from "lucide-react";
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
} from "../../api/ai";
import { formatVND } from "../../lib/format";

// ─── Tab definitions ────────────────────────────────────────────────

const TABS = [
  {
    id: "product",
    label: "Nội dung sản phẩm",
    desc: "Viết bài chuẩn SEO",
    icon: FileText,
    color: "text-rose-600 bg-rose-50 border-rose-200",
  },
  {
    id: "price",
    label: "Gợi ý giá bán",
    desc: "Tối ưu biên lợi nhuận",
    icon: DollarSign,
    color: "text-amber-600 bg-amber-50 border-amber-200",
  },
  {
    id: "chat",
    label: "Trả lời chat",
    desc: "Phản hồi khách 24/7",
    icon: MessageSquare,
    color: "text-blue-600 bg-blue-50 border-blue-200",
  },
  {
    id: "insights",
    label: "Sức khỏe Shop",
    desc: "Chẩn đoán vận hành",
    icon: Activity,
    color: "text-emerald-600 bg-emerald-50 border-emerald-200",
  },
  {
    id: "shop",
    label: "Mô tả gian hàng",
    desc: "Slogan & định vị",
    icon: Store,
    color: "text-purple-600 bg-purple-50 border-purple-200",
  },
] as const;

type TabId = (typeof TABS)[number]["id"];

// ─── Copy helper ────────────────────────────────────────────────────

function CopyButton({ text, label = "Sao chép" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const copy = useCallback(() => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      toast.success("Đã sao chép vào bộ nhớ tạm!");
      setTimeout(() => setCopied(false), 2000);
    });
  }, [text]);

  return (
    <button
      type="button"
      onClick={copy}
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all shadow-2xs",
        copied
          ? "border-emerald-300 bg-emerald-50 text-emerald-700"
          : "border-line bg-white text-ink-soft hover:border-accent hover:text-accent hover:bg-stone-50"
      )}
      title="Sao chép nội dung"
    >
      {copied ? (
        <Check size={13} className="text-emerald-600 shrink-0" />
      ) : (
        <Copy size={13} className="shrink-0" />
      )}
      <span>{copied ? "Đã chép" : label}</span>
    </button>
  );
}

// ─── Form field helpers ─────────────────────────────────────────────

function FormField({
  label,
  required,
  icon: Icon,
  children,
}: {
  label: string;
  required?: boolean;
  icon?: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center gap-1.5 text-xs font-bold text-ink">
        {Icon && <Icon size={14} className="text-ink-soft shrink-0" />}
        <span>{label}</span>
        {required && <span className="text-rose-500">*</span>}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  "w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs font-medium text-ink placeholder:text-ink-soft/60 outline-none transition-all focus:border-accent focus:ring-2 focus:ring-accent/15 shadow-2xs";
const textareaClass = `${inputClass} resize-none`;

// ─── Main Component ─────────────────────────────────────────────────

export function SellerAiPage() {
  const [activeTab, setActiveTab] = useState<TabId>("product");
  const engine: AiEngine = "ckey";

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      {/* ═══ AI Banner ═══ */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#1c1815] via-[#2d1215] to-[#8e0f12] p-6 text-white shadow-md border-b-2 border-gold/40">
        {/* Background ambient glow */}
        <div className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />
        <div className="pointer-events-none absolute left-1/3 -bottom-12 h-48 w-48 rounded-full bg-gold/10 blur-2xl" />

        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/10 border border-gold/40 shadow-inner backdrop-blur-md">
              <Sparkles size={24} className="text-gold animate-pulse" aria-hidden />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                  Trợ lý AI cho Người bán sàn<span className="text-gold">.</span>
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-gold/20 border border-gold/40 px-2.5 py-0.5 text-[11px] font-bold text-gold">
                  PRO AI
                </span>
              </div>
              <p className="mt-1 text-xs text-stone-300 max-w-2xl">
                Tối ưu sản phẩm chuẩn SEO, định giá thị trường, phản hồi chat thông minh &amp; chẩn đoán sức khỏe gian hàng tự động.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-2 rounded-xl border border-white/20 bg-black/40 px-3.5 py-2 text-xs font-semibold text-white shadow-xs backdrop-blur-md">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <Cpu size={14} className="text-gold" />
              <span>CKey · Qwen v2.5</span>
            </div>
          </div>
        </div>
      </div>

      {/* ═══ Tab Navigation Bar (Card Tabs) ═══ */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {TABS.map(({ id, label, desc, icon: Icon, color }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={clsx(
                "group relative flex flex-col items-start p-3.5 rounded-xl border text-left transition-all shadow-2xs",
                isActive
                  ? "bg-white border-accent shadow-xs ring-1 ring-accent/20"
                  : "bg-white/70 border-line hover:border-line-strong hover:bg-white"
              )}
            >
              <div className="flex items-center justify-between w-full mb-2">
                <span
                  className={clsx(
                    "p-2 rounded-xl border transition-colors",
                    isActive ? "bg-accent text-white border-accent" : color
                  )}
                >
                  <Icon size={18} />
                </span>
                {isActive && (
                  <span className="h-2 w-2 rounded-full bg-accent animate-pulse" />
                )}
              </div>
              <span
                className={clsx(
                  "text-xs font-bold transition-colors",
                  isActive ? "text-accent" : "text-ink group-hover:text-accent"
                )}
              >
                {label}
              </span>
              <span className="text-[11px] text-ink-soft/70 mt-0.5 truncate w-full">
                {desc}
              </span>
            </button>
          );
        })}
      </div>

      {/* ═══ Tab Content ═══ */}
      <div className="min-h-[450px]">
        {activeTab === "product" && <ProductContentTab engine={engine} />}
        {activeTab === "price" && <PriceSuggestionTab engine={engine} />}
        {activeTab === "chat" && <ChatReplyTab engine={engine} />}
        {activeTab === "insights" && <BusinessInsightsTab />}
        {activeTab === "shop" && <ShopDescriptionTab engine={engine} />}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// TAB 1: Product Content
// ═══════════════════════════════════════════════════════════════════

function ProductContentTab({ engine }: { engine: AiEngine }) {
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

// ═══════════════════════════════════════════════════════════════════
// TAB 2: Price Suggestion
// ═══════════════════════════════════════════════════════════════════

function PriceSuggestionTab({ engine }: { engine: AiEngine }) {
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

// ═══════════════════════════════════════════════════════════════════
// TAB 3: Chat Reply
// ═══════════════════════════════════════════════════════════════════

function ChatReplyTab({ engine }: { engine: AiEngine }) {
  const [customerMessage, setCustomerMessage] = useState("");
  const [conversationContext, setConversationContext] = useState("");
  const [productId, setProductId] = useState("");
  const [tone, setTone] = useState("friendly");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ChatReplyResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerMessage.trim()) {
      toast.error("Vui lòng nhập tin nhắn của khách hàng");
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
      toast.success("Đã soạn tin trả lời thành công!");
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
          <div className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-200">
            <MessageSquare size={18} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-ink">Soạn tin phản hồi khách hàng</h2>
            <p className="text-xs text-ink-soft">
              Dán câu hỏi của khách, AI sẽ soạn phản hồi tự động chuẩn chỉnh.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Tin nhắn của khách hàng" required icon={MessageSquare}>
            <textarea
              className={textareaClass}
              rows={3}
              placeholder='VD: "Shop ơi sản phẩm này còn màu đen size L không ạ?"'
              value={customerMessage}
              onChange={(e) => setCustomerMessage(e.target.value)}
            />
          </FormField>

          <FormField label="Ngữ cảnh câu chuyện (nếu có)">
            <textarea
              className={textareaClass}
              rows={2}
              placeholder="Tóm tắt trao đổi trước đó..."
              value={conversationContext}
              onChange={(e) => setConversationContext(e.target.value)}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="ID Sản phẩm">
              <input
                type="number"
                className={inputClass}
                placeholder="VD: 42"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
              />
            </FormField>

            <FormField label="Giọng văn phản hồi">
              <select
                className={inputClass}
                value={tone}
                onChange={(e) => setTone(e.target.value)}
              >
                <option value="friendly">Thân thiện &amp; Nhiệt tình</option>
                <option value="professional">Chuyên nghiệp &amp; Lịch sự</option>
                <option value="concise">Ngắn gọn &amp; Trực diện</option>
                <option value="enthusiastic">Sôi nổi &amp; Khuyến mãi</option>
              </select>
            </FormField>
          </div>

          <SubmitButton loading={loading} label="Soạn tin nhắn AI" />
        </form>
      </div>

      {/* Result Card */}
      <div className="rounded-2xl border border-line bg-white p-6 shadow-xs flex flex-col">
        <div className="flex items-center justify-between border-b border-line pb-4 mb-5">
          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-blue-500" />
            <h2 className="text-sm font-bold text-ink">Giao diện tin nhắn gợi ý</h2>
          </div>
          {result && <CopyButton text={result.suggestedReply} label="Sao chép câu trả lời" />}
        </div>

        {loading ? (
          <ResultSkeleton />
        ) : result ? (
          <div className="space-y-4 flex-1 overflow-y-auto">
            {/* Realistic Chat Bubble Container */}
            <div className="rounded-2xl border border-line bg-stone-50 p-4 space-y-3">
              {/* Customer Prompt Bubble */}
              <div className="flex flex-col items-end">
                <span className="text-[10px] text-ink-soft mb-1">Khách hàng</span>
                <div className="rounded-2xl rounded-tr-xs bg-stone-200 px-4 py-2.5 text-xs text-ink max-w-[85%] shadow-2xs">
                  {customerMessage}
                </div>
              </div>

              {/* AI Response Bubble */}
              <div className="flex flex-col items-start">
                <span className="text-[10px] text-accent font-bold mb-1 flex items-center gap-1">
                  <Bot size={12} /> Trợ lý AI Shop
                </span>
                <div className="rounded-2xl rounded-tl-xs bg-accent text-white px-4 py-3 text-xs leading-relaxed max-w-[90%] shadow-xs">
                  <p className="whitespace-pre-wrap">{result.suggestedReply}</p>
                </div>
              </div>
            </div>

            {/* Stock Status Badge if present */}
            {result.stockStatus && (
              <div className="rounded-xl border border-line bg-white p-3 flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-soft">Tình trạng kho hàng</span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                  {result.stockStatus}
                </span>
              </div>
            )}
          </div>
        ) : (
          <EmptyResult message="Dán câu hỏi của khách hàng để AI gợi ý câu trả lời tự động." />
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
      toast.success("Đã hoàn thành chẩn đoán sức khỏe Shop!");
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "Có lỗi xảy ra, vui lòng thử lại"
      );
    } finally {
      setLoading(false);
    }
  };

  const scoreColor =
    (result?.healthScore ?? 0) >= 80
      ? "text-emerald-700"
      : (result?.healthScore ?? 0) >= 50
      ? "text-amber-700"
      : "text-rose-700";

  const scoreBg =
    (result?.healthScore ?? 0) >= 80
      ? "from-emerald-50 to-teal-50 border-emerald-200"
      : (result?.healthScore ?? 0) >= 50
      ? "from-amber-50 to-yellow-50 border-amber-200"
      : "from-rose-50 to-red-50 border-rose-200";

  const priorityBadge = (p: string) => {
    switch (p) {
      case "high":
        return "bg-rose-100 text-rose-700 border-rose-200";
      case "medium":
        return "bg-amber-100 text-amber-800 border-amber-200";
      default:
        return "bg-sky-100 text-sky-700 border-sky-200";
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner Action */}
      <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-line bg-white p-6 shadow-xs sm:flex-row">
        <div className="flex items-center gap-3.5">
          <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 shrink-0">
            <Activity size={24} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-ink">Chẩn đoán Sức khỏe Gian hàng</h2>
            <p className="text-xs text-ink-soft">
              Phân tích chỉ số doanh thu, tỷ lệ đơn hủy, lưu lượng truy cập &amp; khuyến nghị tự động.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleFetch}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-xs font-bold text-white shadow-xs transition-all hover:bg-accent-strong disabled:opacity-60 shrink-0"
        >
          {loading ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <TrendingUp size={16} />
          )}
          <span>{loading ? "Đang chẩn đoán…" : "Chẩn đoán ngay"}</span>
        </button>
      </div>

      {loading && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="animate-pulse rounded-2xl border border-line bg-white p-5 space-y-3"
            >
              <div className="h-4 w-24 rounded bg-stone-100" />
              <div className="h-8 w-16 rounded bg-stone-100" />
              <div className="h-3 w-full rounded bg-stone-100" />
            </div>
          ))}
        </div>
      )}

      {!loading && result && (
        <>
          {/* Health Score Gauge */}
          <div
            className={clsx(
              "rounded-2xl border bg-gradient-to-r p-6 text-center shadow-xs",
              scoreBg
            )}
          >
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
              Điểm sức khỏe kinh doanh gian hàng
            </span>
            <p className={clsx("tnum mt-1 text-5xl font-extrabold tracking-tight", scoreColor)}>
              {result.healthScore}
              <span className="text-base font-medium text-ink-soft"> / 100</span>
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Findings */}
            <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
              <h3 className="flex items-center gap-2 text-sm font-bold text-ink border-b border-line pb-3 mb-4">
                <AlertTriangle size={15} className="text-amber-500" />
                <span>Phát hiện &amp; Cảnh báo chính</span>
              </h3>
              <div className="space-y-3">
                {result.findings.map((f, i) => (
                  <div key={i} className="rounded-xl border border-line p-3.5 bg-stone-50/50">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span
                        className={clsx(
                          "rounded-full px-2 py-0.5 text-[10px] font-bold border",
                          priorityBadge(f.priority)
                        )}
                      >
                        {f.priority === "high"
                          ? "Ưu tiên cao"
                          : f.priority === "medium"
                          ? "Trung bình"
                          : "Thấp"}
                      </span>
                      <span className="text-xs font-bold text-ink">{f.title}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-ink-soft">{f.detail}</p>
                  </div>
                ))}
                {result.findings.length === 0 && (
                  <p className="py-6 text-center text-xs text-ink-soft">
                    Không có bất thường nào được ghi nhận 🎉
                  </p>
                )}
              </div>
            </div>

            {/* Recommendations */}
            <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
              <h3 className="flex items-center gap-2 text-sm font-bold text-ink border-b border-line pb-3 mb-4">
                <Sparkles size={15} className="text-gold" />
                <span>Khuyến nghị hành động cải thiện</span>
              </h3>
              <div className="space-y-2.5">
                {result.recommendations.map((r, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 rounded-xl border border-line bg-stone-50/50">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent/10 text-accent font-bold text-xs">
                      {i + 1}
                    </span>
                    <span className="text-xs font-medium text-ink leading-relaxed">{r}</span>
                  </div>
                ))}
                {result.recommendations.length === 0 && (
                  <p className="py-6 text-center text-xs text-ink-soft">
                    Gian hàng đang vận hành tối ưu.
                  </p>
                )}
              </div>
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
            <p className="text-xs text-ink-soft">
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
              <span className="text-[10px] uppercase font-bold text-gold tracking-wider">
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
                <span className="text-xs font-semibold text-ink-soft">Chính sách cam kết</span>
                <CopyButton text={result.policies.join("\n")} />
              </div>
              <div className="space-y-1.5 p-3 rounded-xl bg-stone-50 border border-line">
                {result.policies.map((p, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs text-ink font-medium">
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

// ═══════════════════════════════════════════════════════════════════
// Shared Sub-components
// ═══════════════════════════════════════════════════════════════════

function SubmitButton({ loading, label }: { loading: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-xs font-bold text-white shadow-xs transition-all hover:bg-accent-strong active:scale-[0.99] disabled:opacity-60"
    >
      {loading ? (
        <Loader2 size={16} className="animate-spin" aria-hidden />
      ) : (
        <Sparkles size={16} aria-hidden />
      )}
      <span>{loading ? "AI đang xử lý…" : label}</span>
    </button>
  );
}

function ResultBlock({ label, text }: { label: string; text: string }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-ink-soft">{label}</span>
        <CopyButton text={text} />
      </div>
      <div className="rounded-xl border border-line bg-stone-50/70 p-3.5">
        <p className="whitespace-pre-wrap text-xs leading-relaxed text-ink">{text}</p>
      </div>
    </div>
  );
}

function ResultSkeleton() {
  return (
    <div className="space-y-4 my-auto">
      {[0, 1, 2].map((i) => (
        <div key={i} className="animate-pulse space-y-2">
          <div className="h-3 w-28 rounded bg-stone-200" />
          <div className="rounded-xl border border-line bg-stone-100 p-4 space-y-2">
            <div className="h-3 w-full rounded bg-stone-200" />
            <div className="h-3 w-4/5 rounded bg-stone-200" />
            <div className="h-3 w-2/3 rounded bg-stone-200" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyResult({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 my-auto py-12 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-stone-100 text-stone-400">
        <Sparkles size={24} />
      </div>
      <p className="text-xs font-medium text-ink-soft max-w-xs">{message}</p>
    </div>
  );
}
