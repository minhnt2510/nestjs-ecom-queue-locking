import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { toast } from "sonner";
import {
  Sparkles,
  X,
  Send,
  Loader2,
  Bot,
  User,
  ShoppingBag,
  Tag,
  RotateCcw,
  Copy,
  ExternalLink,
  Image as ImageIcon,
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import {
  askBuyerAssistant,
  askShoppingAssistant,
  type ShoppingAssistantProduct,
  type ShoppingAssistantVoucher,
  type AiEngine,
} from "../api/ai";
import { formatVND } from "../lib/format";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  image?: string;
  imageName?: string;
  products?: ShoppingAssistantProduct[];
  vouchers?: ShoppingAssistantVoucher[];
  links?: Array<{ label: string; to: string }>;
  modelUsed?: string;
  time: string;
}

const QUICK_PROMPTS = [
  "🎁 Gợi ý quà tặng dưới 500k",
  "🔥 Sản phẩm nào đang bán chạy?",
  "🎟️ Hôm nay có voucher giảm giá nào?",
  "👟 Tìm giày thể thao nam êm chân",
];

/** Người mua đã đăng nhập: thêm câu hỏi tra cứu đơn, trả hàng, chính sách */
const BUYER_PROMPTS = [
  "📦 Đơn hàng gần đây của tôi thế nào?",
  "↩️ Yêu cầu trả hàng của tôi tới đâu rồi?",
  "📜 Chính sách đổi trả bao nhiêu ngày?",
  ...QUICK_PROMPTS.slice(0, 2),
];

export function AiShoppingAssistant() {
  const { user } = useAuth();
  const quickPrompts = user ? BUYER_PROMPTS : QUICK_PROMPTS;
  const [isOpen, setIsOpen] = useState(false);
  const engine: AiEngine = "ckey";
  const [style, setStyle] = useState<"helpful" | "humorous" | "concise">(
    "helpful",
  );
  const [input, setInput] = useState("");
  const [selectedImage, setSelectedImage] = useState<{
    file: File;
    base64: string;
    name: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Xin chào! Mình là **Trợ lý Mua sắm AI** của sàn. Mình có thể giúp bạn tìm kiếm sản phẩm ưng ý, so sánh giá, tìm kiếm bằng hình ảnh và săn mã giảm giá hời nhất! Bạn cần tìm gì hôm nay?",
      time: "Vừa xong",
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      inputRef.current?.focus();
    }
  }, [isOpen, messages]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Vui lòng chọn một tệp hình ảnh hợp lệ (PNG, JPG, WEBP)!");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Kích thước ảnh tối đa là 5MB!");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setSelectedImage({
        file,
        base64: reader.result as string,
        name: file.name,
      });
      toast.success(`Đã chọn ảnh: ${file.name}`);
    };
    reader.readAsDataURL(file);
  };

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || input).trim();
    if ((!text && !selectedImage) || loading) return;

    const currentImage = selectedImage;

    const userMsg: Message = {
      id: String(Date.now()),
      role: "user",
      content:
        text ||
        (currentImage
          ? `[Tìm kiếm sản phẩm qua ảnh: ${currentImage.name}]`
          : ""),
      image: currentImage?.base64,
      imageName: currentImage?.name,
      time: new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSelectedImage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setLoading(true);

    try {
      const history = messages
        .filter((m) => m.id !== "welcome")
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }));

      // Đã đăng nhập: trợ lý người mua (tra cứu đơn, trả hàng, chính sách + tư vấn sản phẩm); khách: trợ lý mua sắm công khai
      const payload = {
        message: text,
        imageBase64: currentImage?.base64,
        imageName: currentImage?.name,
        history,
        style,
      };
      const res = user
        ? await askBuyerAssistant(payload)
        : await askShoppingAssistant({ ...payload, engine });
      const links = "links" in res.data ? (res.data as { links: Array<{ label: string; to: string }> }).links : [];

      const assistantMsg: Message = {
        id: String(Date.now() + 1),
        role: "assistant",
        content: res.data.reply,
        products: res.data.suggestedProducts,
        vouchers: res.data.suggestedVouchers,
        links,
        modelUsed: res.data.modelUsed,
        time: new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      console.error("Failed to query shopping assistant", err);
      toast.error(
        err?.response?.data?.message ||
          "Trợ lý AI đang bận. Vui lòng thử lại sau!",
      );
      const errorMsg: Message = {
        id: String(Date.now() + 1),
        role: "assistant",
        content:
          "Rất tiếc, đã có lỗi kết nối tới máy chủ AI. Bạn hãy thử lại sau ít giây nhé!",
        time: new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content:
          "Hội thoại đã được làm mới! Bạn muốn tìm kiếm sản phẩm nào hoặc cần tư vấn món đồ gì?",
        time: "Vừa xong",
      },
    ]);
    setSelectedImage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    toast.success("Đã làm mới cuộc trò chuyện.");
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast.success(`Đã sao chép mã: ${code}`);
  };

  return (
    <>
      {/* Floating Trigger Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-ink px-4 py-3 text-white border border-gold/50 shadow-lift transition-all duration-300 hover:scale-105 hover:bg-black/90 active:scale-95 group"
          title="Trợ lý Mua sắm AI"
          aria-label="Mở Trợ lý Mua sắm AI"
        >
          <div className="relative flex items-center justify-center">
            <Sparkles size={18} className="text-gold animate-pulse" />
            <span className="absolute -top-1 -right-1 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-gold opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-gold"></span>
            </span>
          </div>
          <span className="font-semibold text-xs tracking-wide text-paper">
            Trợ lý AI
          </span>
        </button>
      )}

      {/* Chat Window Modal */}
      {isOpen && (
        <div className="fixed bottom-4 right-4 z-50 flex h-[620px] w-[92vw] max-w-[420px] flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-lift animate-in fade-in slide-in-from-bottom-5 duration-200 sm:bottom-6 sm:right-6">
          {/* Header */}
          <div className="relative bg-ink px-4 py-3.5 text-paper border-b border-gold/30">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 border border-gold/30 backdrop-blur-sm">
                  <Bot size={20} className="text-gold" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-bold font-display tracking-tight text-paper">
                      Trợ lý Mua sắm sàn<span className="text-gold">.</span>
                    </h3>
                    <span className="inline-flex items-center rounded-full bg-gold-soft/20 border border-gold/40 px-1.5 py-0.2 text-[10px] font-bold text-gold">
                      AI
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-300">
                    Tư vấn tìm hàng &amp; săn deal độc quyền
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleReset}
                  className="rounded-lg p-1.5 text-stone-300 transition-colors hover:bg-white/10 hover:text-white"
                  title="Làm mới hội thoại"
                >
                  <RotateCcw size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-lg p-1.5 text-stone-300 transition-colors hover:bg-white/10 hover:text-white"
                  title="Đóng chat"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Engine & Style Selector Bar */}
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px]">
              <span className="flex items-center gap-1 rounded-lg bg-black/40 px-2 py-1 text-stone-200">
                <Sparkles size={11} /> CKey · Qwen
              </span>

              {/* Style selector */}
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value as any)}
                className="rounded-lg bg-black/40 px-2 py-1 text-[11px] text-stone-200 outline-none border border-white/10"
              >
                <option value="helpful" className="text-ink bg-white">
                  Tư vấn chu đáo
                </option>
                <option value="humorous" className="text-ink bg-white">
                  Hài hước / Hóm hỉnh
                </option>
                <option value="concise" className="text-ink bg-white">
                  Ngắn gọn
                </option>
              </select>
            </div>
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-body-bg">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={clsx(
                  "flex gap-2.5 text-xs",
                  msg.role === "user" ? "justify-end" : "justify-start",
                )}
              >
                {msg.role === "assistant" && (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent border border-accent/20">
                    <Bot size={15} />
                  </div>
                )}

                <div
                  className={clsx(
                    "max-w-[85%] space-y-2 rounded-2xl px-3.5 py-2.5 shadow-xs",
                    msg.role === "user"
                      ? "bg-accent text-white rounded-br-none"
                      : "bg-white text-ink border border-line rounded-bl-none",
                  )}
                >
                  {/* User Uploaded Image */}
                  {msg.image && (
                    <div className="overflow-hidden rounded-xl border border-line bg-paper-emit shadow-xs">
                      <img
                        src={msg.image}
                        alt={msg.imageName || "Ảnh tải lên"}
                        className="max-h-48 w-full rounded-xl object-contain"
                      />
                      {msg.imageName && (
                        <p className="px-2 py-1 text-[10px] text-stone-300 truncate flex items-center gap-1">
                          <ImageIcon size={10} />
                          {msg.imageName}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Text message */}
                  {msg.content && (
                    <div className="whitespace-pre-line leading-relaxed">
                      {msg.content}
                    </div>
                  )}

                  {/* Suggested Products Cards */}
                  {msg.products && msg.products.length > 0 && (
                    <div className="mt-2 space-y-2 pt-2 border-t border-line">
                      <p className="font-semibold text-[11px] text-accent flex items-center gap-1">
                        <ShoppingBag size={12} /> Sản phẩm gợi ý:
                      </p>
                      <div className="grid grid-cols-1 gap-1.5">
                        {msg.products.map((p) => (
                          <Link
                            key={p.id}
                            to={`/products/${p.id}`}
                            onClick={() => setIsOpen(false)}
                            className="flex items-center gap-2 rounded-lg border border-line bg-paper-emit p-2 transition-all hover:bg-white hover:border-accent group"
                          >
                            {p.image ? (
                              <img
                                src={p.image}
                                alt={p.name}
                                className="h-11 w-11 rounded-md object-cover border border-line"
                              />
                            ) : (
                              <div className="flex h-11 w-11 items-center justify-center rounded-md bg-paper-emit text-ink-soft">
                                <ShoppingBag size={16} />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="truncate font-medium text-ink group-hover:text-accent">
                                {p.name}
                              </p>
                              <p className="font-bold text-accent text-[11px]">
                                {formatVND(p.price)}
                              </p>
                            </div>
                            <ExternalLink
                              size={13}
                              className="text-ink-soft group-hover:text-accent"
                            />
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Suggested Vouchers */}
                  {msg.vouchers && msg.vouchers.length > 0 && (
                    <div className="mt-2 space-y-1.5 pt-2 border-t border-line">
                      <p className="font-semibold text-[11px] text-gold flex items-center gap-1">
                        <Tag size={12} /> Voucher có thể áp dụng:
                      </p>
                      <div className="space-y-1">
                        {msg.vouchers.map((v) => (
                          <div
                            key={v.code}
                            className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-gold bg-gold-soft/50 px-2.5 py-1.5"
                          >
                            <div>
                              <span className="font-mono font-bold text-ink">
                                {v.code}
                              </span>
                              <span className="mx-1 text-gold">•</span>
                              <span className="text-[11px] text-ink-soft font-medium">
                                {v.discount}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => copyCode(v.code)}
                              className="flex items-center gap-1 rounded bg-gold px-2 py-0.5 text-[10px] font-bold text-ink hover:bg-gold/90 active:scale-95 transition-all"
                            >
                              <Copy size={10} />
                              Chép
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Đường dẫn tới trang xử lý (đơn hàng, trả hàng) */}
                  {msg.links && msg.links.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5 pt-2 border-t border-line">
                      {msg.links.map((l) => (
                        <Link
                          key={l.to + l.label}
                          to={l.to}
                          onClick={() => setIsOpen(false)}
                          className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-soft/30 px-2.5 py-0.5 text-[11px] font-semibold text-accent hover:bg-accent-soft"
                        >
                          {l.label}
                          <ExternalLink size={10} />
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* Message footer metadata */}
                  <div
                    className={clsx(
                      "flex items-center justify-between pt-1 text-[10px]",
                      msg.role === "user"
                        ? "text-white/70"
                        : "text-ink-soft/70",
                    )}
                  >
                    <span>{msg.time}</span>
                  </div>
                </div>

                {msg.role === "user" && (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-paper-emit text-ink border border-line">
                    <User size={15} />
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-ink-soft">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent border border-accent/20">
                  <Bot size={15} />
                </div>
                <div className="flex items-center gap-1.5 rounded-2xl bg-white border border-line px-3 py-2 shadow-xs">
                  <Loader2 size={13} className="animate-spin text-accent" />
                  <span className="text-ink-soft">
                    CKey đang soạn câu trả lời...
                  </span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompts */}
          <div className="border-t border-line bg-white px-3 py-2">
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSend(prompt)}
                  disabled={loading}
                  className="shrink-0 rounded-full border border-line bg-paper-emit px-2.5 py-1 text-[11px] font-medium text-ink transition-colors hover:border-accent hover:text-accent hover:bg-accent-soft/30 disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Image Preview Bar */}
          {selectedImage && (
            <div className="flex items-center justify-between border-t border-line bg-paper-emit px-3 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={selectedImage.base64}
                  alt="Preview"
                  className="h-10 w-10 rounded-lg object-cover border border-line shadow-xs"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink">
                    {selectedImage.name}
                  </p>
                  <p className="text-[10px] text-ink-soft">
                    AI sẽ nhận diện sản phẩm trong ảnh này
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedImage(null);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                className="rounded-full p-1 text-ink-soft hover:bg-paper hover:text-ink transition-colors"
                title="Xoá ảnh"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Input Footer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-line bg-white p-3"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileSelect}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
              className={clsx(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-all",
                selectedImage
                  ? "border-accent bg-accent-soft text-accent shadow-xs ring-2 ring-accent/20"
                  : "border-line bg-paper-emit text-ink-soft hover:bg-white hover:text-accent hover:border-accent",
              )}
              title="Tải ảnh lên để AI nhận diện & tìm sản phẩm"
            >
              <ImageIcon size={17} />
            </button>

            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                selectedImage
                  ? "Hỏi thêm về ảnh này (hoặc bấm gửi ngay)..."
                  : "Hỏi AI hoặc tải ảnh lên để tìm kiếm..."
              }
              disabled={loading}
              className="flex-1 rounded-xl border border-line-strong bg-paper-emit px-3.5 py-2 text-xs text-ink placeholder:text-ink-soft/60 outline-none transition-colors focus:border-accent focus:bg-white focus:ring-2 focus:ring-accent/20"
            />
            <button
              type="submit"
              disabled={(!input.trim() && !selectedImage) || loading}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-white shadow-xs transition-all hover:bg-accent-strong active:scale-95 disabled:opacity-40"
              title="Gửi tin nhắn"
            >
              {loading ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Send size={15} />
              )}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
