import { useRef, useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowUp, MessageCircle, Sparkles, Quote } from 'lucide-react';
import clsx from 'clsx';
import { askProduct, useReviewInsights, type AskResult } from '../api';
import { AiBadge, Stars } from './AiBadge';

interface Turn {
  question: string;
  result?: AskResult;
  error?: boolean;
}

/** "Hỏi AI về sản phẩm này": ô hỏi + câu gợi ý; trả lời tại chỗ kèm đánh giá làm dẫn chứng. */
export function AskProduct({ productId, sellerId }: { productId: number; sellerId?: number }) {
  const insights = useReviewInsights(productId);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const mutation = useMutation({
    mutationFn: (q: string) => askProduct(productId, q),
    onSuccess: (result, q) => setTurns((t) => t.map((x) => (x.question === q && !x.result ? { ...x, result } : x))),
    onError: (_e, q) => setTurns((t) => t.map((x) => (x.question === q && !x.result ? { ...x, error: true } : x))),
  });

  const ask = (q: string) => {
    const question = q.trim();
    if (question.length < 2 || mutation.isPending) return;
    setTurns((t) => [...t.slice(-4), { question }]);
    setText('');
    mutation.mutate(question);
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    ask(text);
  };

  const suggestions = (insights.data?.suggestedQuestions ?? []).filter((s) => !turns.some((t) => t.question === s));

  return (
    <section className="mt-4 overflow-hidden rounded-lg bg-white shadow-[var(--shadow-card)]">
      <div className="flex items-center justify-between gap-3 border-b border-line bg-gradient-to-r from-gold-soft/70 to-white px-5 py-3.5 sm:px-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-ink">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-gold">
            <Sparkles size={14} aria-hidden />
          </span>
          Hỏi AI về sản phẩm này
        </h2>
        <span className="hidden text-xs text-ink-soft sm:block">Trả lời từ mô tả, thông số và đánh giá thật</span>
      </div>

      <div className="p-5 sm:p-6">
        {turns.length > 0 && (
          <ol className="mb-4 space-y-4">
            {turns.map((t, i) => (
              <li key={`${i}-${t.question}`} className="space-y-2">
                <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-ink px-4 py-2 text-sm text-white">{t.question}</p>
                <div className="max-w-[92%] rounded-2xl rounded-bl-sm border border-line bg-paper px-4 py-3 text-sm text-ink">
                  {t.result ? (
                    <>
                      <div className="mb-1.5">
                        <AiBadge rule={!t.result.usedAi} />
                      </div>
                      <p className="leading-relaxed">{t.result.answer}</p>
                      {t.result.citations.length > 0 && (
                        <ul className="mt-3 space-y-1.5 border-t border-line pt-2.5">
                          {t.result.citations.map((c) => (
                            <li key={c.reviewId} className="flex gap-2 text-xs text-ink-soft">
                              <Quote size={12} className="mt-0.5 shrink-0 text-gold" aria-hidden />
                              <span>
                                “{c.text}” — <span className="font-semibold text-ink">{c.author}</span> <Stars value={c.rating} size={9} />
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  ) : t.error ? (
                    <p className="text-error">Chưa trả lời được lúc này, bạn thử lại sau ít phút nhé.</p>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-ink-soft" aria-live="polite">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold [animation-delay:-0.2s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold [animation-delay:-0.1s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold" />
                      <span className="ml-1 text-xs">Đang đọc mô tả và đánh giá…</span>
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}

        {suggestions.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => ask(s)}
                disabled={mutation.isPending}
                className="cursor-pointer rounded-full border border-line-strong bg-white px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={onSubmit} className="flex items-center gap-2 rounded-full border border-line-strong bg-white py-1.5 pl-4 pr-1.5 focus-within:border-ink">
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={300}
            placeholder="Ví dụ: Có giặt máy được không? Cao 1m70 mặc size nào?"
            className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-soft/70"
            aria-label="Câu hỏi về sản phẩm"
          />
          <button
            type="submit"
            disabled={text.trim().length < 2 || mutation.isPending}
            className={clsx(
              'grid h-9 w-9 shrink-0 place-items-center rounded-full transition-colors',
              text.trim().length >= 2 ? 'cursor-pointer bg-accent text-white hover:bg-accent-strong' : 'bg-paper-emit text-ink-soft',
            )}
            aria-label="Gửi câu hỏi"
          >
            <ArrowUp size={16} aria-hidden />
          </button>
        </form>
        {sellerId && (
          <p className="mt-2.5 text-[11px] text-ink-soft">
            AI có thể chưa chính xác với câu hỏi về chính sách riêng của shop.{' '}
            <Link to={`/chat?sellerId=${sellerId}`} className="inline-flex items-center gap-1 font-semibold text-accent hover:underline">
              <MessageCircle size={11} aria-hidden /> Hỏi shop
            </Link>
          </p>
        )}
      </div>
    </section>
  );
}
