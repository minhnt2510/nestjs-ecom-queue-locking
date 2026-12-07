import { VisualSearchButton } from '@/features/ai-shopping/components/VisualSearch';
import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { BadgeCheck, Loader2, RotateCcw, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { parseSearchIntent, type SearchIntentResult } from '@/features/assistant/api/assistant';
import { errorMessage } from '@/features/auth/context/AuthContext';
import { tr } from '@/lib/i18n';

type Mode = 'product' | 'shop' | 'ai';

const MODES: { key: Mode; label: string; placeholder: string }[] = [
  { key: 'ai', label: tr('home.tim_bang_ai'), placeholder: tr('home.mo_ta_thu_ban_can_vi') },
  { key: 'product', label: tr('home.san_pham_2'), placeholder: tr('home.tim_san_pham_lua_to_tam') },
  { key: 'shop', label: tr('home.gian_hang'), placeholder: tr('home.tim_gian_hang_theo_ten') },
];

const PROMISES = [
  { icon: ShieldCheck, title: tr('home.thanh_toan_an_toan'), text: tr('home.vnpay_hoac_chuyen_khoan_vietqr') },
  { icon: RotateCcw, title: tr('home.doi_tra_de_dang'), text: tr('home.yeu_cau_tra_hang_ngay_tren') },
  { icon: BadgeCheck, title: tr('home.gian_hang_duoc_duyet'), text: tr('home.nguoi_ban_da_qua_kiem_duyet') },
];

/** Bộ lọc AI hiểu được → tham số URL của Sàn Mua Sắm. */
export function intentToParams(r: SearchIntentResult, keyword: string | null) {
  const next = new URLSearchParams();
  // AI gợi ý nhiều loại sản phẩm ("đồ đi biển" → kính râm, dép, đồ bơi): khớp bất kỳ loại nào.
  if ((r.matchAny ?? r.usedAi) && r.keywords.length) next.set('anyKeyword', r.keywords.join(','));
  else if (keyword) next.set('keyword', keyword);
  if (r.categoryId) next.set('categoryId', String(r.categoryId));
  if (r.brandId) next.set('brandId', String(r.brandId));
  if (r.minPrice) next.set('minPrice', String(r.minPrice));
  if (r.maxPrice) next.set('maxPrice', String(r.maxPrice));
  if (r.sortBy && r.order) {
    next.set('sortBy', r.sortBy);
    next.set('order', r.order);
  }
  return next;
}

/**
 * Ô tìm kiếm của Sàn Mua Sắm (tìm bằng AI, theo sản phẩm, theo gian hàng).
 * Bản đầy đủ ở đầu trang kèm dải cam kết; bản gọn (compact) nằm trên trang kết quả để tìm tiếp
 * mà không phải quay lại, điền sẵn câu vừa tìm.
 */
export function StoreSearchHero({ compact = false }: { compact?: boolean }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const aiQuery = (useLocation().state as { aiQuery?: string } | null)?.aiQuery;
  const [mode, setMode] = useState<Mode>(compact && !aiQuery ? 'product' : 'ai');
  const [query, setQuery] = useState(compact ? aiQuery ?? searchParams.get('keyword') ?? '' : '');
  const [loading, setLoading] = useState(false);
  const current = MODES.find((m) => m.key === mode)!;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (mode === 'shop') {
      navigate(q ? `/shops?keyword=${encodeURIComponent(q)}` : '/shops');
      return;
    }
    if (mode === 'product') {
      navigate(q ? `/store?keyword=${encodeURIComponent(q)}` : '/store');
      return;
    }
    if (q.length < 2 || loading) return;
    setLoading(true);
    try {
      const { data } = await parseSearchIntent(q);
      navigate(`/store?${intentToParams(data, data.keyword).toString()}`, {
        state: { aiResult: data, aiQuery: q },
      });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const tabs = (
    <div
      className={clsx('flex items-center gap-6', !compact && 'justify-center')}
      role="tablist"
      aria-label={tr('home.che_do_tim_kiem')}
    >
      {MODES.map((m) => (
        <button
          key={m.key}
          type="button"
          role="tab"
          aria-selected={mode === m.key}
          onClick={() => setMode(m.key)}
          className={clsx(
            'relative inline-flex items-center gap-1.5 pb-2 text-sm font-bold transition-colors',
            !compact && 'sm:text-base',
            mode === m.key
              ? 'text-accent after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:rounded-full after:bg-accent'
              : 'text-ink hover:text-accent',
          )}
        >
          {m.key === 'ai' && <Sparkles size={15} className="text-gold" aria-hidden />}
          {m.label}
        </button>
      ))}
    </div>
  );

  const form = (
    <form
      onSubmit={submit}
      className="mt-2 flex items-center gap-2 rounded-2xl border-2 border-accent/70 bg-white p-1.5 shadow-[0_8px_30px_-14px_rgba(0,0,0,0.25)] transition-shadow focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/10"
    >
      <Search size={18} className="ml-2 shrink-0 text-ink-soft" aria-hidden />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        maxLength={300}
        placeholder={current.placeholder}
        aria-label={current.label}
        className="min-w-0 flex-1 border-0 bg-transparent px-1 py-2.5 text-sm text-ink input-bare outline-none placeholder:text-ink-soft/70 sm:text-base"
      />
      <VisualSearchButton />
      <button
        type="submit"
        disabled={loading || (mode === 'ai' && query.trim().length < 2)}
        className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-strong disabled:cursor-not-allowed disabled:bg-accent/60"
      >
        {loading ? <Loader2 size={16} className="animate-spin" aria-hidden /> : mode === 'ai' ? <Sparkles size={16} aria-hidden /> : <Search size={16} aria-hidden />}
        {tr('home.tim_kiem')}
      </button>
    </form>
  );

  if (compact) {
    return (
      <div className="rounded-2xl border border-line/50 bg-white px-4 pb-4 pt-3">
        {tabs}
        {form}
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-7xl px-4 pt-8">
      <div className="rounded-2xl border border-line/50 bg-gradient-to-br from-white via-paper to-accent-soft/40 px-5 py-8 sm:px-10 sm:py-10">
        <p className="text-center text-xs font-semibold uppercase tracking-[0.2em] text-ink-soft">
          {tr('home.san_thuong_mai_dien_tu_da')}
        </p>
        <h1 className="mt-2 text-center font-display text-2xl font-bold text-ink sm:text-3xl">
          {tr('home.tim_mon_do_thu_cong_ban')}
        </h1>
        <div className="mx-auto mt-6 max-w-3xl">
          {tabs}
          {form}
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {PROMISES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex items-center gap-3 rounded-xl border border-line/50 bg-white px-4 py-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
              <Icon size={20} aria-hidden />
            </span>
            <span>
              <span className="block text-sm font-bold text-ink">{title}</span>
              <span className="block text-xs text-ink-soft">{text}</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
