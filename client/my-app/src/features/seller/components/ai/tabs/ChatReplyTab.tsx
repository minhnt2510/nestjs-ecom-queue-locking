import { useState } from 'react';
import { toast } from 'sonner';
import {
  MessageSquare,
  Sparkles,
  Bot
} from 'lucide-react';
import {
  generateChatReply,
  type AiEngine,
  type ChatReplyResult
} from '@/features/assistant/api/assistant';
import { SubmitButton, ResultSkeleton, EmptyResult } from '@/features/seller/components/ai/AiResult';
import { CopyButton, FormField, inputClass, textareaClass } from '@/features/seller/components/ai/AiFormFields';
// ═══════════════════════════════════════════════════════════════════
// TAB 3: Chat Reply
// ═══════════════════════════════════════════════════════════════════
export function ChatReplyTab({ engine }: { engine: AiEngine }) {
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
            <p className="text-sm text-ink-soft">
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
                <span className="text-[11px] text-ink-soft mb-1">Khách hàng</span>
                <div className="rounded-2xl rounded-tr-xs bg-stone-200 px-4 py-2.5 text-sm text-ink max-w-[85%] shadow-2xs">
                  {customerMessage}
                </div>
              </div>

              {/* AI Response Bubble */}
              <div className="flex flex-col items-start">
                <span className="text-[11px] text-accent font-bold mb-1 flex items-center gap-1">
                  <Bot size={12} /> Trợ lý AI Shop
                </span>
                <div className="rounded-2xl rounded-tl-xs bg-accent text-white px-4 py-3 text-sm leading-relaxed max-w-[90%] shadow-xs">
                  <p className="whitespace-pre-wrap">{result.suggestedReply}</p>
                </div>
              </div>
            </div>

            {/* Stock Status Badge if present */}
            {result.stockStatus && (
              <div className="rounded-xl border border-line bg-white p-3 flex items-center justify-between">
                <span className="text-sm font-semibold text-ink-soft">Tình trạng kho hàng</span>
                <span className="text-sm font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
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
