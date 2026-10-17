import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { toast } from 'sonner';
import { AlertTriangle, BadgeCheck, Bot, CheckCircle2, CircleSlash, Play, Tag, XCircle } from 'lucide-react';
import { automationControllerOverview, automationControllerRun, automationControllerUpdate } from '../../api/hooks';
import { errorMessage } from '../../auth/AuthContext';
import { Button } from '../../components/ui/Button';
import { formatDateTime } from '../../lib/format';

type Rule = 'AUTO_CONFIRM' | 'MARKDOWN' | 'LOW_STOCK';
type Status = 'SUCCESS' | 'SKIPPED' | 'FAILED';

interface Settings {
  autoConfirmEnabled: boolean;
  autoConfirmMaxAmount: number | null;
  autoConfirmSkipRisky: boolean;
  autoConfirmCreateShipment: boolean;
  markdownEnabled: boolean;
  markdownIdleDays: number;
  markdownPercent: number;
  markdownDurationDays: number;
  markdownLastRunAt: string | null;
  lowStockEnabled: boolean;
  lowStockLastRunAt: string | null;
}
interface LogRow {
  id: number;
  rule: Rule;
  status: Status;
  message: string;
  refType: string | null;
  refId: number | null;
  details: { items?: Array<{ name: string; stock: number; suggest: number }> } | null;
  createdAt: string;
}
interface Overview {
  settings: Settings;
  logs: LogRow[];
  stats7d: Partial<Record<Rule, Partial<Record<Status, number>>>>;
}

const KEY = ['/seller/automation'];
const RULE_LABEL: Record<Rule, string> = { AUTO_CONFIRM: 'Tự xác nhận đơn', MARKDOWN: 'Xả hàng tồn lâu', LOW_STOCK: 'Cảnh báo sắp hết hàng' };
const STATUS_META: Record<Status, { label: string; cls: string; icon: typeof CheckCircle2 }> = {
  SUCCESS: { label: 'Đã làm', cls: 'text-emerald-700 bg-emerald-50', icon: CheckCircle2 },
  SKIPPED: { label: 'Bỏ qua', cls: 'text-amber-700 bg-amber-50', icon: CircleSlash },
  FAILED: { label: 'Lỗi', cls: 'text-red-700 bg-red-50', icon: XCircle },
};

function Toggle({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={clsx('relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50', checked ? 'bg-accent' : 'bg-line-strong')}
    >
      <span className={clsx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
    </button>
  );
}

function NumberInput({ label, value, onChange, min, max, suffix, placeholder }: {
  label: string; value: number | null; onChange: (v: number | null) => void; min: number; max: number; suffix?: string; placeholder?: string;
}) {
  const [text, setText] = useState(value == null ? '' : String(value));
  useEffect(() => setText(value == null ? '' : String(value)), [value]);
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold text-ink-soft">
      {label}
      <span className="flex items-center gap-1.5">
        <input
          type="number"
          className="input h-9 w-32 text-sm"
          value={text}
          min={min}
          max={max}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            if (text.trim() === '') return onChange(null);
            const n = Math.round(Number(text));
            if (!Number.isFinite(n)) return;
            onChange(Math.min(max, Math.max(min, n)));
          }}
        />
        {suffix && <span className="font-normal">{suffix}</span>}
      </span>
    </label>
  );
}

function RuleCard({ icon: Icon, title, desc, enabled, onToggle, onRun, running, stats, lastRun, children }: {
  icon: typeof Bot; title: string; desc: string; enabled: boolean; onToggle: (v: boolean) => void; onRun: () => void; running: boolean;
  stats?: Partial<Record<Status, number>>; lastRun?: string | null; children: ReactNode;
}) {
  return (
    <section className={clsx('rounded-lg bg-white p-5 shadow-[var(--shadow-card)] transition-opacity', !enabled && 'opacity-90')}>
      <div className="flex items-start gap-3">
        <span className={clsx('grid h-10 w-10 shrink-0 place-items-center rounded-full', enabled ? 'bg-accent text-white' : 'bg-paper-emit text-ink-soft')}><Icon size={18} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-ink">{title}</h2>
            <Toggle checked={enabled} onChange={onToggle} />
          </div>
          <p className="mt-0.5 text-sm text-ink-soft">{desc}</p>
          <div className="mt-4 flex flex-wrap items-end gap-4">{children}</div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
            <p className="tnum text-xs text-ink-soft">
              7 ngày qua: <strong className="text-emerald-700">{stats?.SUCCESS ?? 0}</strong> đã làm · <strong className="text-amber-700">{stats?.SKIPPED ?? 0}</strong> bỏ qua · <strong className="text-red-700">{stats?.FAILED ?? 0}</strong> lỗi
              {lastRun ? ` · chạy gần nhất ${formatDateTime(lastRun)}` : ''}
            </p>
            <Button variant="soft" className="btn--sm inline-flex items-center gap-1" disabled={!enabled || running} onClick={onRun}>
              <Play size={13} />{running ? 'Đang chạy…' : 'Chạy ngay'}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Seller: Trung tâm tự động hoá (tự xác nhận đơn, xả hàng tồn lâu, cảnh báo sắp hết hàng) */
export function SellerAutomationPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: KEY,
    queryFn: async () => (await automationControllerOverview()).data as unknown as Overview,
    refetchInterval: 30_000,
  });
  const update = useMutation({
    mutationFn: async (patch: Partial<Settings>) => (await automationControllerUpdate(patch as never)).data as unknown as Overview,
    onSuccess: (o) => {
      qc.setQueryData(KEY, o);
      toast.success('Đã lưu cài đặt tự động hoá');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const [runningRule, setRunningRule] = useState<Rule | null>(null);
  const run = useMutation({
    mutationFn: async (rule: Rule) => (await automationControllerRun(rule)).data as unknown as { message: string; overview: Overview },
    onMutate: (rule) => setRunningRule(rule),
    onSuccess: (r) => {
      qc.setQueryData(KEY, r.overview);
      toast.success(r.message);
    },
    onError: (e) => toast.error(errorMessage(e)),
    onSettled: () => setRunningRule(null),
  });
  const [filter, setFilter] = useState<Rule | ''>('');

  if (isLoading || !data) return <p className="p-6 text-sm text-ink-soft">Đang tải…</p>;
  const s = data.settings;
  const set = (patch: Partial<Settings>) => update.mutate(patch);
  const logs = data.logs.filter((l) => !filter || l.rule === filter);

  return (
    <div>
      <div className="flex items-center gap-2">
        <Bot className="text-accent" size={22} />
        <h1 className="page-title">Tự động hoá</h1>
      </div>
      <p className="mt-1 max-w-3xl text-sm text-ink-soft">
        Bật quy tắc để hệ thống tự làm thay bạn. Mọi việc hệ thống đã làm hoặc bỏ qua đều được ghi vào nhật ký bên dưới. Các lượt quét chạy nền qua hàng đợi công việc,
        không bao giờ xử lý trùng một đơn.
      </p>

      <div className="mt-5 grid gap-4 xl:grid-cols-3">
        <RuleCard
          icon={BadgeCheck}
          title="Tự xác nhận đơn"
          desc="Đơn mới đủ điều kiện được xác nhận ngay (quét mỗi phút). Đơn không đạt điều kiện vẫn chờ bạn xử lý."
          enabled={s.autoConfirmEnabled}
          onToggle={(v) => set({ autoConfirmEnabled: v })}
          onRun={() => run.mutate('AUTO_CONFIRM')}
          running={runningRule === 'AUTO_CONFIRM'}
          stats={data.stats7d.AUTO_CONFIRM}
        >
          <NumberInput label="Giá trị đơn tối đa" value={s.autoConfirmMaxAmount} onChange={(v) => set({ autoConfirmMaxAmount: v })} min={0} max={1_000_000_000} suffix="đ" placeholder="Không giới hạn" />
          <label className="flex items-center gap-2 text-sm text-ink"><Toggle checked={s.autoConfirmSkipRisky} onChange={(v) => set({ autoConfirmSkipRisky: v })} />Bỏ qua khách bị gắn cờ rủi ro COD</label>
          <label className="flex items-center gap-2 text-sm text-ink"><Toggle checked={s.autoConfirmCreateShipment} onChange={(v) => set({ autoConfirmCreateShipment: v })} />Tạo vận đơn luôn</label>
        </RuleCard>

        <RuleCard
          icon={Tag}
          title="Xả hàng tồn lâu"
          desc="Mỗi ngày tìm sản phẩm còn hàng nhưng không bán được, tự tạo khuyến mãi giảm giá có thời hạn."
          enabled={s.markdownEnabled}
          onToggle={(v) => set({ markdownEnabled: v })}
          onRun={() => run.mutate('MARKDOWN')}
          running={runningRule === 'MARKDOWN'}
          stats={data.stats7d.MARKDOWN}
          lastRun={s.markdownLastRunAt}
        >
          <NumberInput label="Không bán được trong" value={s.markdownIdleDays} onChange={(v) => v != null && set({ markdownIdleDays: v })} min={1} max={365} suffix="ngày" />
          <NumberInput label="Giảm" value={s.markdownPercent} onChange={(v) => v != null && set({ markdownPercent: v })} min={5} max={70} suffix="%" />
          <NumberInput label="Trong" value={s.markdownDurationDays} onChange={(v) => v != null && set({ markdownDurationDays: v })} min={1} max={30} suffix="ngày" />
        </RuleCard>

        <RuleCard
          icon={AlertTriangle}
          title="Cảnh báo sắp hết hàng"
          desc="Mỗi ngày gửi thông báo các SKU dưới ngưỡng tồn kho (mặc định 5, chỉnh trong Kho hàng) kèm số lượng gợi ý nên nhập."
          enabled={s.lowStockEnabled}
          onToggle={(v) => set({ lowStockEnabled: v })}
          onRun={() => run.mutate('LOW_STOCK')}
          running={runningRule === 'LOW_STOCK'}
          stats={data.stats7d.LOW_STOCK}
          lastRun={s.lowStockLastRunAt}
        >
          <Link to="/seller/inventory" className="text-sm font-semibold text-accent hover:underline">Chỉnh ngưỡng tồn kho →</Link>
        </RuleCard>
      </div>

      <section className="mt-6 rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">Nhật ký tự động</h2>
          <div className="flex flex-wrap gap-2">
            {(['', 'AUTO_CONFIRM', 'MARKDOWN', 'LOW_STOCK'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setFilter(r)}
                className={clsx('rounded-full border px-3 py-1 text-xs font-semibold', filter === r ? 'border-accent bg-accent text-white' : 'border-line-strong bg-white text-ink-soft hover:text-ink')}
              >
                {r ? RULE_LABEL[r] : 'Tất cả'}
              </button>
            ))}
          </div>
        </div>
        {logs.length === 0 ? (
          <p className="py-10 text-center text-sm text-ink-soft">Chưa có hoạt động nào.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {logs.map((l) => {
              const meta = STATUS_META[l.status];
              const Icon = meta.icon;
              return (
                <li key={l.id} className="flex gap-3 py-2.5">
                  <span className={clsx('mt-0.5 inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-[11px] font-semibold', meta.cls)}><Icon size={12} />{meta.label}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-ink">
                      {l.refType === 'ORDER' && l.refId ? (
                        <Link to={`/seller/orders/${l.refId}`} className="hover:text-accent">{l.message}</Link>
                      ) : (
                        l.message
                      )}
                    </p>
                    {l.details?.items && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-ink-soft">
                        {l.details.items.slice(0, 4).map((i) => `${i.name}: còn ${i.stock}${i.suggest ? `, nên nhập ${i.suggest}` : ''}`).join(' · ')}
                      </p>
                    )}
                    <p className="text-[11px] text-ink-soft">{RULE_LABEL[l.rule]} · {formatDateTime(l.createdAt)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
