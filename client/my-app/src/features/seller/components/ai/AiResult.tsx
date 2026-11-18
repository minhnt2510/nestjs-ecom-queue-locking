import {
  Sparkles,
  Loader2
} from 'lucide-react';
import { CopyButton } from "@/features/seller/components/ai/AiFormFields";

// ═══════════════════════════════════════════════════════════════════
// Shared Sub-components
// ═══════════════════════════════════════════════════════════════════
export function SubmitButton({ loading, label }: { loading: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-xs font-bold text-white shadow-xs transition-all hover:bg-accent-strong active:scale-[0.99] disabled:opacity-60"
    >
      {loading ? (
        <Loader2 size={16} className="animate-spin" aria-hidden />
      ) : (
        <Sparkles size={16} aria-hidden />
      )}
      <span>{loading ? "AI đang xử lý…" : label}</span>
    </button>
  );
}

export function ResultBlock({ label, text }: { label: string; text: string }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-ink-soft">{label}</span>
        <CopyButton text={text} />
      </div>
      <div className="rounded-xl border border-line bg-stone-50/70 p-3.5">
        <p className="whitespace-pre-wrap text-xs leading-relaxed text-ink">{text}</p>
      </div>
    </div>
  );
}

export function ResultSkeleton() {
  return (
    <div className="space-y-4 my-auto">
      {[0, 1, 2].map((i) => (
        <div key={i} className="animate-pulse space-y-2">
          <div className="h-3 w-28 rounded bg-stone-200" />
          <div className="rounded-xl border border-line bg-stone-100 p-4 space-y-2">
            <div className="h-3 w-full rounded bg-stone-200" />
            <div className="h-3 w-4/5 rounded bg-stone-200" />
            <div className="h-3 w-2/3 rounded bg-stone-200" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyResult({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 my-auto py-12 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-stone-100 text-stone-400">
        <Sparkles size={24} />
      </div>
      <p className="text-xs font-medium text-ink-soft max-w-xs">{message}</p>
    </div>
  );
}
