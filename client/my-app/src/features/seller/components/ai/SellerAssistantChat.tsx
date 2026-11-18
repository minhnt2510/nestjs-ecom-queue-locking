import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import clsx from 'clsx';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { sellerAssistantControllerChat, useSellerAssistantControllerSamples } from '@/api/hooks';
import { errorMessage } from '@/features/auth/context/AuthContext';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  links?: Array<{ label: string; to: string }>;
  usedAi?: boolean;
}

const GREETING: ChatMessage = {
  role: 'assistant',
  content: 'Chào bạn, mình là trợ lý dữ liệu của shop. Mình xem được doanh thu, đơn cần xử lý, sản phẩm bán chạy, tồn kho, trả hàng và tài chính. Mình chỉ đọc dữ liệu, việc thao tác bạn làm ở trang tương ứng.',
};

/**
 * Trợ lý AI nổi ở góc màn hình kênh người bán. Hội thoại chỉ giữ trong phiên (state của layout),
 * mỗi câu hỏi gửi kèm vài tin gần nhất để AI hiểu ngữ cảnh.
 */
export function SellerAssistantChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [input, setInput] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const samplesQuery = useSellerAssistantControllerSamples({ query: { enabled: open, staleTime: Infinity, select: (res) => res.data.questions } });

  const chatMutation = useMutation({
    mutationFn: (history: ChatMessage[]) =>
      sellerAssistantControllerChat({
        // Bỏ lời chào mặc định; chỉ gửi nội dung, không gửi đường dẫn
        messages: history.filter((m) => m !== GREETING).slice(-8).map(({ role, content }) => ({ role, content })),
      }),
    onSuccess: (res) =>
      setMessages((prev) => [...prev, { role: 'assistant', content: res.data.reply, links: res.data.links, usedAi: res.data.usedAi }]),
    onError: (err) => setMessages((prev) => [...prev, { role: 'assistant', content: `Không lấy được dữ liệu: ${errorMessage(err)}` }]),
  });

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, chatMutation.isPending, open]);

  const ask = (text: string) => {
    const content = text.trim().slice(0, 1000);
    if (!content || chatMutation.isPending) return;
    const next = [...messages, { role: 'user' as const, content }];
    setMessages(next);
    setInput('');
    chatMutation.mutate(next);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    ask(input);
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-[300] inline-flex items-center gap-2 rounded-full bg-ink px-4 py-3 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-105"
          aria-label="Mở trợ lý AI"
        >
          <Bot size={18} aria-hidden /> Trợ lý AI
        </button>
      )}
      {open && (
        <section
          className="fixed bottom-5 right-5 z-[300] flex h-[min(560px,calc(100svh-6rem))] w-[min(380px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl"
          aria-label="Trợ lý AI của shop"
        >
          <header className="flex items-center justify-between gap-2 border-b border-line bg-ink px-4 py-3 text-white">
            <p className="flex items-center gap-2 text-sm font-bold">
              <Sparkles size={16} className="text-gold" aria-hidden /> Trợ lý dữ liệu shop
            </p>
            <button type="button" onClick={() => setOpen(false)} className="rounded p-1 hover:bg-white/10" aria-label="Đóng trợ lý">
              <X size={16} />
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-paper px-3 py-3">
            {messages.map((m, i) => (
              <div key={i} className={clsx('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div
                  className={clsx(
                    'max-w-[88%] rounded-2xl px-3 py-2 text-sm leading-relaxed',
                    m.role === 'user' ? 'bg-accent text-white' : 'border border-line bg-white text-ink',
                  )}
                >
                  <p className="whitespace-pre-line">{m.content}</p>
                  {m.links && m.links.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.links.map((l) => (
                        <Link
                          key={l.to + l.label}
                          to={l.to}
                          className="rounded-full border border-accent/30 bg-accent/5 px-2.5 py-0.5 text-xs font-semibold text-accent hover:bg-accent/10"
                        >
                          {l.label}
                        </Link>
                      ))}
                    </div>
                  )}
                  {m.role === 'assistant' && m.usedAi === false && (
                    <p className="mt-1 text-[11px] text-ink-soft">AI đang bận, câu trả lời được dựng tự động từ dữ liệu.</p>
                  )}
                </div>
              </div>
            ))}
            {chatMutation.isPending && <p className="text-xs text-ink-soft">Trợ lý đang xem dữ liệu…</p>}
            {messages.length === 1 && (samplesQuery.data?.length ?? 0) > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {samplesQuery.data!.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => ask(q)}
                    className="rounded-full border border-line bg-white px-3 py-1 text-xs text-ink hover:border-accent hover:text-accent"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={submit} className="flex items-center gap-2 border-t border-line p-2">
            <input
              className="input flex-1 !py-2 text-sm"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi về doanh thu, đơn hàng, tồn kho…"
              maxLength={1000}
              aria-label="Câu hỏi cho trợ lý"
            />
            <button
              type="submit"
              disabled={!input.trim() || chatMutation.isPending}
              className="grid h-9 w-9 place-items-center rounded-full bg-accent text-white disabled:opacity-40"
              aria-label="Gửi"
            >
              <Send size={15} />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
