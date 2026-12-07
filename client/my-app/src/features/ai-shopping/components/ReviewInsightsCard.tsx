import { useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { ThumbsDown, ThumbsUp, Quote } from 'lucide-react';
import { useReviewInsights, type ReviewTopic } from '../api';
import { AiBadge, Stars } from './AiBadge';

/** "Khách hàng nói gì": tóm tắt AI + thanh phân bố sao + chủ đề khen/chê (bấm để xem trích dẫn). */
export function ReviewInsightsCard({ productId }: { productId: number }) {
  const { data, isPending, isError } = useReviewInsights(productId);
  const [active, setActive] = useState<string | null>(null);

  if (isError) return null;
  if (isPending)
    return (
      <section className="mt-4 rounded-lg bg-white p-5 shadow-[var(--shadow-card)] sm:p-6" aria-busy>
        <div className="h-4 w-40 animate-pulse rounded bg-paper-emit" />
        <div className="mt-4 space-y-2">
          <div className="h-3 w-full animate-pulse rounded bg-paper-emit" />
          <div className="h-3 w-4/5 animate-pulse rounded bg-paper-emit" />
        </div>
      </section>
    );
  if (!data || data.count === 0) return null;

  const topic = data.topics.find((t) => t.key === active) ?? null;
  const max = Math.max(1, ...Object.values(data.distribution));

  return (
    <section className="mt-4 overflow-hidden rounded-lg bg-white shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5 sm:px-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-ink">
          Khách hàng nói gì
          <AiBadge rule={!data.usedAi} />
        </h2>
        <span className="text-xs text-ink-soft">Tổng hợp từ {data.count} đánh giá</span>
      </div>

      <div className="grid gap-6 p-5 sm:p-6 md:grid-cols-[200px_1fr]">
        {/* Điểm & phân bố sao */}
        <div>
          <div className="flex items-end gap-2">
            <span className="font-display text-5xl font-bold leading-none text-ink">{data.average.toFixed(1)}</span>
            <span className="pb-1 text-sm text-ink-soft">/ 5</span>
          </div>
          <div className="mt-1.5">
            <Stars value={data.average} size={15} />
          </div>
          <p className="mt-1 text-xs font-semibold text-success">{data.satisfied}% hài lòng</p>
          <ul className="mt-4 space-y-1.5">
            {([5, 4, 3, 2, 1] as const).map((s) => {
              const n = data.distribution[String(s) as '1'];
              return (
                <li key={s} className="flex items-center gap-2 text-xs text-ink-soft">
                  <span className="w-3 tnum">{s}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper-emit">
                    <div className="h-full rounded-full bg-gold" style={{ width: `${(n / max) * 100}%` }} />
                  </div>
                  <span className="w-6 text-right tnum">{n}</span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Tóm tắt + chủ đề */}
        <div className="min-w-0">
          <p className="rounded-md border-l-2 border-gold bg-gold-soft/40 px-4 py-3 text-sm leading-relaxed text-ink">
            {data.summary}
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Highlights icon={<ThumbsUp size={14} />} tone="good" title="Được khen" items={data.pros} />
            <Highlights icon={<ThumbsDown size={14} />} tone="warn" title="Cần lưu ý" items={data.cons} empty="Chưa có góp ý đáng kể" />
          </div>

          {data.topics.length > 0 && (
            <>
              <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-ink-soft">Chủ đề được nhắc đến</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {data.topics.map((t) => (
                  <TopicChip key={t.key} topic={t} active={active === t.key} onClick={() => setActive(active === t.key ? null : t.key)} />
                ))}
              </div>
            </>
          )}

          {topic && (
            <ul className="mt-3 space-y-2" aria-live="polite">
              {topic.quotes.map((q) => (
                <li key={`${q.reviewId}-${q.text}`} className="flex gap-2.5 rounded-md bg-paper-emit px-3.5 py-2.5 text-sm">
                  <Quote size={14} className="mt-0.5 shrink-0 text-gold" aria-hidden />
                  <div className="min-w-0">
                    <p className="text-ink">{q.text}</p>
                    <p className="mt-1 flex items-center gap-2 text-[11px] text-ink-soft">
                      <Stars value={q.rating} size={10} /> {q.author}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

function Highlights({
  icon,
  tone,
  title,
  items,
  empty = '—',
}: {
  icon: ReactNode;
  tone: 'good' | 'warn';
  title: string;
  items: string[];
  empty?: string;
}) {
  return (
    <div className={clsx('rounded-md border px-3.5 py-3', tone === 'good' ? 'border-success/25 bg-success/5' : 'border-accent/20 bg-accent-soft/60')}>
      <p className={clsx('flex items-center gap-1.5 text-xs font-bold', tone === 'good' ? 'text-success' : 'text-accent')}>
        {icon}
        {title}
      </p>
      <p className="mt-1.5 text-sm text-ink">{items.length ? items.join(' · ') : <span className="text-ink-soft">{empty}</span>}</p>
    </div>
  );
}

function TopicChip({ topic, active, onClick }: { topic: ReviewTopic; active: boolean; onClick: () => void }) {
  const total = topic.positive + topic.negative || 1;
  const goodShare = Math.round((topic.positive / total) * 100);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        'group inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all',
        active ? 'border-ink bg-ink text-white' : 'border-line-strong bg-white text-ink hover:border-ink',
      )}
    >
      {topic.label}
      <span className={clsx('tnum', active ? 'text-white/75' : 'text-ink-soft')}>{topic.mentions}</span>
      {topic.positive + topic.negative > 0 && (
        <span
          className="h-1.5 w-8 overflow-hidden rounded-full"
          style={{ background: `linear-gradient(90deg, var(--success) ${goodShare}%, var(--accent) ${goodShare}%)` }}
          aria-label={`${goodShare}% tích cực`}
        />
      )}
    </button>
  );
}
