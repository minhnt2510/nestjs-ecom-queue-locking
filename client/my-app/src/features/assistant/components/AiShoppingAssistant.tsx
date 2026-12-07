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
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  askBuyerAssistant,
  askShoppingAssistant,
  type ShoppingAssistantProduct,
  type ShoppingAssistantVoucher,
  type AiEngine,
} from "@/features/assistant/api/assistant";
import { formatVND } from "@/utils/format";
import { AssistantActions, type AssistantAction } from "@/features/ai-shopping/components/AssistantActions";
import { tr } from '@/lib/i18n';

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  image?: string;
  imageName?: string;
  products?: ShoppingAssistantProduct[];
  vouchers?: ShoppingAssistantVoucher[];
  links?: Array<{ label: string; to: string }>;
  /** Hành động trợ lý đề xuất (thêm giỏ, lưu mã, so sánh), cần người mua bấm xác nhận */
  actions?: AssistantAction[];
  modelUsed?: string;
  time: string;
}

const QUICK_PROMPTS = [
  tr('assistant.goi_y_qua_tang_duoi_500k'),
  tr('assistant.san_pham_nao_dang_ban_chay'),
  tr('assistant.hom_nay_co_voucher_giam_gia'),
  tr('assistant.tim_giay_the_thao_nam_em'),
];

/** Người mua đã đăng nhập: thêm câu hỏi tra cứu đơn, trả hàng, chính sách */
const BUYER_PROMPTS = [
  tr('assistant.don_hang_gan_day_cua_toi'),
  tr('assistant.yeu_cau_tra_hang_cua_toi'),
  tr('assistant.chinh_sach_doi_tra_bao_nhieu'),
  ...QUICK_PROMPTS.slice(0, 2),
  // Trợ lý đề xuất hành động (thêm giỏ / so sánh), người mua bấm xác nhận
  'Thêm ví da nam bán chạy vào giỏ giúp mình',
  'So sánh giúp mình vài mẫu nhẫn bạc',
];

export function AiShoppingAssistant() {
  const { user } = useAuth();
  const quickPrompts = user ? BUYER_PROMPTS : QUICK_PROMPTS;
  const [isOpen, setIsOpen] = useState(false);
  const engine: AiEngine = "ckey";
  // Luôn trả lời ngắn gọn (không cho chọn phong cách).
  const style = "concise" as const;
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
        tr('assistant.xin_chao_minh_la_tro_ly'),
      time: tr('assistant.vua_xong'),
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
      toast.success(tr('assistant.da_chon_anh', { name: file.name }));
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
          ? tr('assistant.tim_kiem_san_pham_qua_anh', { name: currentImage.name })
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
        actions: "actions" in res.data ? ((res.data as { actions?: AssistantAction[] }).actions ?? []) : [],
        modelUsed: res.data.modelUsed,
        time: new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      console.error("Failed to query shopping assistant", err);
      // Máy chủ trả lời được (vd. 429 hết lượt: "thử lại sau X giây") thì hiện đúng câu đó trong khung chat.
      const serverMessage: unknown = err?.response?.data?.message;
      const content =
        typeof serverMessage === "string" && serverMessage.trim()
          ? serverMessage
          : err?.response
            ? tr('assistant.tro_ly_dang_ban_ban_thu')
            : tr('assistant.khong_ket_noi_duoc_toi_may');
      toast.error(content);
      const errorMsg: Message = {
        id: String(Date.now() + 1),
        role: "assistant",
        content,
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
          tr('assistant.hoi_thoai_da_duoc_lam_moi'),
        time: tr('assistant.vua_xong'),
      },
    ]);
    setSelectedImage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    toast.success(tr('assistant.da_lam_moi_cuoc_tro_chuyen'));
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast.success(tr('assistant.da_sao_chep_ma', { code: code }));
  };

  return (
    <>
      {/* Floating Trigger Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-ink px-4 py-3 text-white border border-gold/50 shadow-lift transition-all duration-300 hover:scale-105 hover:bg-black/90 active:scale-95 group"
          title={tr('assistant.tro_ly_vendaria')}
          aria-label={tr('assistant.mo_tro_ly_vendaria')}
        >
          <div className="relative flex items-center justify-center">
            <Sparkles size={18} className="text-gold animate-pulse" />
            <span className="absolute -top-1 -right-1 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-gold opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-gold"></span>
            </span>
          </div>
          <span className="font-semibold text-xs tracking-wide text-paper">
            {tr('assistant.tro_ly_ai')}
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
                      {tr('assistant.tro_ly_vendaria')}
                    </h3>
                    <span className="inline-flex items-center rounded-full bg-gold-soft/20 border border-gold/40 px-1.5 py-0.2 text-[10px] font-bold text-gold">
                      AI
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-soft/60">
                    {tr('assistant.tu_van_tim_hang_amp_san')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleReset}
                  className="rounded-lg p-1.5 text-ink-soft/60 transition-colors hover:bg-white/10 hover:text-white"
                  title={tr('assistant.lam_moi_hoi_thoai')}
                >
                  <RotateCcw size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-lg p-1.5 text-ink-soft/60 transition-colors hover:bg-white/10 hover:text-white"
                  title={tr('assistant.dong_chat')}
                >
                  <X size={18} />
                </button>
              </div>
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
                        alt={msg.imageName || tr('assistant.anh_tai_len')}
                        className="max-h-48 w-full rounded-xl object-contain"
                      />
                      {msg.imageName && (
                        <p className="px-2 py-1 text-[10px] text-ink-soft/60 truncate flex items-center gap-1">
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
                        <ShoppingBag size={12} /> {tr('assistant.san_pham_goi_y')}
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
                        <Tag size={12} /> {tr('assistant.voucher_co_the_ap_dung')}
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
                              {tr('assistant.chep')}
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

                  {msg.actions && msg.actions.length > 0 && (
                    <AssistantActions actions={msg.actions} onNavigate={() => setIsOpen(false)} />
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
                    {tr('assistant.dang_soan_cau_tra_loi')}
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
                    {tr('assistant.ai_se_nhan_dien_san_pham')}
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
                title={tr('assistant.xoa_anh')}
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
              title={tr('assistant.tai_anh_len_de_ai_nhan')}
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
                  ? tr('assistant.hoi_them_ve_anh_nay_hoac')
                  : tr('assistant.hoi_ai_hoac_tai_anh_len')
              }
              disabled={loading}
              className="flex-1 rounded-xl border border-line-strong bg-paper-emit px-3.5 py-2 text-xs text-ink placeholder:text-ink-soft/60 outline-none transition-colors focus:border-accent focus:bg-white focus:ring-2 focus:ring-accent/20"
            />
            <button
              type="submit"
              disabled={(!input.trim() && !selectedImage) || loading}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-white shadow-xs transition-all hover:bg-accent-strong active:scale-95 disabled:opacity-40"
              title={tr('assistant.gui_tin_nhan')}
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
