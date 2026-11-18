import { useState, useCallback } from 'react';
import clsx from 'clsx';
import { toast } from 'sonner';
import {
  Check,
  Copy
} from 'lucide-react';
// ─── Copy helper ────────────────────────────────────────────────────
export function CopyButton({ text, label = "Sao chép" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const copy = useCallback(() => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      toast.success("Đã sao chép vào bộ nhớ tạm!");
      setTimeout(() => setCopied(false), 2000);
    });
  }, [text]);

  return (
    <button
      type="button"
      onClick={copy}
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all shadow-2xs",
        copied
          ? "border-emerald-300 bg-emerald-50 text-emerald-700"
          : "border-line bg-white text-ink-soft hover:border-accent hover:text-accent hover:bg-stone-50"
      )}
      title="Sao chép nội dung"
    >
      {copied ? (
        <Check size={13} className="text-emerald-600 shrink-0" />
      ) : (
        <Copy size={13} className="shrink-0" />
      )}
      <span>{copied ? "Đã chép" : label}</span>
    </button>
  );
}

// ─── Form field helpers ─────────────────────────────────────────────
export function FormField({
  label,
  required,
  icon: Icon,
  children,
}: {
  label: string;
  required?: boolean;
  icon?: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center gap-1.5 text-xs font-bold text-ink">
        {Icon && <Icon size={14} className="text-ink-soft shrink-0" />}
        <span>{label}</span>
        {required && <span className="text-rose-500">*</span>}
      </span>
      {children}
    </label>
  );
}

export const inputClass =
  "w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs font-medium text-ink placeholder:text-ink-soft/60 outline-none transition-all focus:border-accent focus:ring-2 focus:ring-accent/15 shadow-2xs";

export const textareaClass = `${inputClass} resize-none`;
