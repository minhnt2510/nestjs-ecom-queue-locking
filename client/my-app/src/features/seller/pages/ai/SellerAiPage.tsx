import { useState } from "react";
import clsx from "clsx";
import {
  FileText,
  DollarSign,
  MessageSquare,
  Store,
  Sparkles,
  Cpu,
} from "lucide-react";
import {
  type AiEngine
} from "@/features/assistant/api/assistant";
import { ProductContentTab } from "@/features/seller/components/ai/tabs/ProductContentTab";
import { PriceSuggestionTab } from "@/features/seller/components/ai/tabs/PriceSuggestionTab";
import { ChatReplyTab } from "@/features/seller/components/ai/tabs/ChatReplyTab";
import { ShopDescriptionTab } from "@/features/seller/components/ai/tabs/ShopDescriptionTab";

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
    id: "shop",
    label: "Mô tả gian hàng",
    desc: "Slogan & định vị",
    icon: Store,
    color: "text-purple-600 bg-purple-50 border-purple-200",
  },
] as const;

type TabId = (typeof TABS)[number]["id"];

// ─── Copy helper ────────────────────────────────────────────────────
// ─── Form field helpers ─────────────────────────────────────────────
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
                  Trợ lý AI cho Người bán Vendaria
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
        {activeTab === "shop" && <ShopDescriptionTab engine={engine} />}
      </div>
    </div>
  );
}

