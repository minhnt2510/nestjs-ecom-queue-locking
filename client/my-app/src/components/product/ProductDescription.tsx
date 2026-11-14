import type { ReactNode } from 'react';
import clsx from 'clsx';
import { Feather, Gift, Info, Ruler, ShieldCheck, Sparkles } from 'lucide-react';

/**
 * Mô tả sản phẩm có cấu trúc. Định dạng do người bán / script dữ liệu viết:
 *   đoạn đầu                → lời giới thiệu
 *   "## Tiêu đề"            → mục
 *   "- Nhãn: nội dung"      → dòng thông số (khi cả mục đều theo dạng này)
 *   "- nội dung"            → gạch đầu dòng
 * Mô tả cũ chỉ có một đoạn văn vẫn hiển thị bình thường.
 */
interface Section {
  title: string;
  paragraphs: string[];
  items: string[];
}

const SPEC_LINE = /^([^:]{2,40}):\s+(.+)$/;

function parse(text: string) {
  const intro: string[] = [];
  const sections: Section[] = [];
  let current: Section | null = null;
  for (const raw of text.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('## ')) {
      current = { title: line.slice(3).trim(), paragraphs: [], items: [] };
      sections.push(current);
    } else if (line.startsWith('- ')) {
      if (current) current.items.push(line.slice(2).trim());
      else intro.push(line.slice(2).trim());
    } else if (current) {
      current.paragraphs.push(line);
    } else {
      intro.push(line);
    }
  }
  return { intro, sections };
}

function iconFor(title: string): ReactNode {
  const t = title.toLocaleLowerCase('vi');
  if (t.includes('câu chuyện')) return <Feather size={16} aria-hidden />;
  if (t.includes('thông số') || t.includes('chất liệu')) return <Ruler size={16} aria-hidden />;
  if (t.includes('đóng gói')) return <Gift size={16} aria-hidden />;
  if (t.includes('bảo quản')) return <Sparkles size={16} aria-hidden />;
  if (t.includes('bảo hành') || t.includes('đổi trả')) return <ShieldCheck size={16} aria-hidden />;
  return <Info size={16} aria-hidden />;
}

function SectionTitle({ title }: { title: string }) {
  return (
    <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-ink">
      <span className="grid h-7 w-7 place-items-center rounded-full bg-gold-soft text-gold">{iconFor(title)}</span>
      {title}
    </h3>
  );
}

export function ProductDescription({ text }: { text: string }) {
  const { intro, sections } = parse(text);
  const isSpecs = (s: Section) => s.items.length > 0 && s.items.every((i) => SPEC_LINE.test(i));
  const story = sections.filter((s) => s.paragraphs.length > 0 && s.items.length === 0);
  const specs = sections.filter(isSpecs);
  const lists = sections.filter((s) => !story.includes(s) && !specs.includes(s));

  return (
    <div className="mt-3 space-y-6">
      {intro.map((p) => (
        <p key={p} className="font-display text-lg leading-relaxed text-ink sm:text-xl">
          {p}
        </p>
      ))}

      {story.map((s) => (
        <section key={s.title} className="rounded-lg border-l-2 border-gold bg-paper-emit/60 px-4 py-3.5">
          <SectionTitle title={s.title} />
          {s.paragraphs.map((p) => (
            <p key={p} className="mt-2 text-sm leading-relaxed text-ink-soft">
              {p}
            </p>
          ))}
        </section>
      ))}

      {specs.map((s) => (
        <section key={s.title}>
          <SectionTitle title={s.title} />
          <dl className="mt-3 overflow-hidden rounded-lg border border-line">
            {s.items.map((item, i) => {
              const [, label, value] = item.match(SPEC_LINE) ?? [];
              return (
                <div key={item} className={clsx('grid gap-1 px-4 py-2.5 text-sm sm:grid-cols-[minmax(0,13rem)_1fr] sm:gap-4', i % 2 === 0 ? 'bg-white' : 'bg-paper-emit/50')}>
                  <dt className="font-semibold text-ink">{label}</dt>
                  <dd className="leading-relaxed text-ink-soft">{value}</dd>
                </div>
              );
            })}
          </dl>
        </section>
      ))}

      {lists.length > 0 && (
        <div className={clsx('grid gap-4', lists.length >= 3 ? 'lg:grid-cols-3' : lists.length === 2 ? 'md:grid-cols-2' : '')}>
          {lists.map((s) => (
            <section key={s.title} className="rounded-lg border border-line bg-white p-4">
              <SectionTitle title={s.title} />
              {s.paragraphs.map((p) => (
                <p key={p} className="mt-2 text-sm leading-relaxed text-ink-soft">
                  {p}
                </p>
              ))}
              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink-soft">
                {s.items.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
