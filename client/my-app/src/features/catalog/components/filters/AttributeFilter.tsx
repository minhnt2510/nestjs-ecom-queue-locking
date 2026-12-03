import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { catalogFiltersQuery } from '@/features/catalog/utils/attributeFilterQuery';
import { tr } from '@/lib/i18n';

/** Đọc/ghi tham số `attrs` dạng `id:giá trị;id:min-max` (GĐ5.5). */
export function parseAttrs(raw: string | null): Record<number, string> {
  const out: Record<number, string> = {};
  for (const part of (raw ?? '').split(';')) {
    const i = part.indexOf(':');
    if (i > 0) out[Number(part.slice(0, i))] = part.slice(i + 1);
  }
  return out;
}
export function formatAttrs(map: Record<number, string>): string | null {
  const s = Object.entries(map)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
  return s || null;
}

/** Bộ lọc thuộc tính của danh mục đang xem (SELECT, BOOLEAN, NUMBER theo khoảng). */
export function AttributeFilter({
  categoryId,
  value,
  onChange,
}: {
  categoryId: number;
  value: string | null;
  onChange: (next: string | null) => void;
}) {
  const { data: attrs = [] } = useQuery(catalogFiltersQuery(categoryId));
  const current = parseAttrs(value);
  const set = (id: number, v: string) => onChange(formatAttrs({ ...current, [id]: current[id] === v ? '' : v }));
  const usable = attrs.filter((a) => a.type !== 'TEXT');
  if (!usable.length) return null;
  return (
    <div className="mt-4 space-y-4 rounded-lg bg-white p-4 shadow-[var(--shadow-card)]">
      <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">{tr('catalog.thuoc_tinh')}</p>
      {usable.map((a) => (
        <div key={a.id}>
          <p className="mb-1.5 text-sm font-semibold text-ink">
            {a.name}
            {a.unit ? ` (${a.unit})` : ''}
          </p>
          {a.type === 'NUMBER' ? (
            <NumberRange
              value={current[a.id]}
              onApply={(range) => onChange(formatAttrs({ ...current, [a.id]: range }))}
            />
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {(a.type === 'BOOLEAN' ? ['true', 'false'] : a.options).map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => set(a.id, o)}
                  className={clsx(
                    'rounded-full border px-2.5 py-1 text-xs',
                    current[a.id] === o ? 'border-accent bg-accent text-white' : 'border-line text-ink hover:border-accent',
                  )}
                >
                  {a.type === 'BOOLEAN' ? (o === 'true' ? tr('catalog.co') : tr('catalog.khong')) : o}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function NumberRange({ value, onApply }: { value?: string; onApply: (range: string) => void }) {
  const [min, max] = (value ?? '').split('-');
  return (
    <form
      className="flex items-center gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const a = String(f.get('min') ?? '').trim();
        const b = String(f.get('max') ?? '').trim();
        onApply(a || b ? `${a || 0}-${b || 1e9}` : '');
      }}
    >
      <input name="min" defaultValue={min} inputMode="decimal" placeholder={tr('catalog.tu')} className="input h-8 w-20 text-xs" />
      <span className="text-ink-soft">–</span>
      <input name="max" defaultValue={max && max !== '1000000000' ? max : ''} inputMode="decimal" placeholder={tr('catalog.den')} className="input h-8 w-20 text-xs" />
      <button type="submit" className="rounded-lg border border-line px-2 py-1 text-xs hover:border-accent">{tr('catalog.loc')}</button>
    </form>
  );
}
