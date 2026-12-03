import { useState, type ReactNode } from 'react';
import clsx from 'clsx';
import {
  House,
  Store
} from 'lucide-react';
import { type JourneyStage } from '@/features/orders/utils/shipmentJourney';
import { StageIcon } from '@/features/orders/components/shipment/map/mapUtils';
import { tr } from '@/lib/i18n';

export function MapIconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-white/95 text-ink-soft shadow-md backdrop-blur-sm transition-colors hover:text-accent"
    >
      {children}
    </button>
  );
}

export function ViewButton({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: ReactNode; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        'inline-flex h-9 items-center gap-1.5 px-3 text-xs font-semibold transition-colors',
        active ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink',
      )}
    >
      {icon}
      {children}
    </button>
  );
}

export function PlaceSummary({ icon, name, label, align = 'left' }: { icon: ReactNode; name: string; label: string; align?: 'left' | 'right' }) {
  return (
    <div className={clsx('flex min-w-0 max-w-[40%] items-center gap-2', align === 'right' && 'flex-row-reverse text-right')}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-paper-emit text-ink">{icon}</span>
      <div className="min-w-0">
        <p className="truncate text-xs font-bold text-ink">{name}</p>
        <p className="truncate text-[11px] text-ink-soft" title={label}>
          {label}
        </p>
      </div>
    </div>
  );
}

export function MapSkeleton() {
  return (
    <div className="absolute inset-0 z-[5] grid place-items-center bg-paper-emit" role="status">
      <div className="absolute inset-0 animate-pulse bg-[radial-gradient(var(--line-strong)_1px,transparent_1px)] [background-size:18px_18px] opacity-70" />
      <div className="relative flex flex-col items-center gap-2 rounded-xl bg-white/90 px-4 py-3 text-ink-soft shadow-sm">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-accent border-t-transparent" />
        <span className="text-xs font-medium">{tr('orders.dang_tai_ban_do_google_maps')}</span>
      </div>
    </div>
  );
}

/** Google Maps nhúng (không cần khoá API). */
export /** Google Maps nhúng (không cần khoá API). */
function GoogleEmbedMap({ src, title }: { src: string; title: string }) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  return (
    <>
      <iframe
        key={src}
        src={src}
        title={title}
        className="absolute inset-0 h-full w-full border-0"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
        onLoad={() => setLoadedSrc(src)}
      />
      {loadedSrc !== src && <MapSkeleton />}
    </>
  );
}

export function PlaceMarker({ kind, label }: { kind: 'origin' | 'destination'; label: string }) {
  const color = kind === 'origin' ? 'bg-ink' : 'bg-accent';
  return (
    <div className="flex flex-col items-center drop-shadow-md">
      <div className={clsx('flex max-w-[180px] items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white', color)}>
        {kind === 'origin' ? <Store size={13} className="shrink-0" aria-hidden /> : <House size={13} className="shrink-0" aria-hidden />}
        <span className="truncate">{label}</span>
      </div>
      <span className={clsx('-mt-1 h-2.5 w-2.5 rotate-45', color)} />
    </div>
  );
}

export function ParcelMarker({ stage }: { stage: JourneyStage }) {
  const delivered = stage === 'DELIVERED';
  const warning = stage === 'FAILED' || stage === 'RETURNING' || stage === 'RETURNED';
  return (
    // Dịch xuống nửa chiều cao để tâm biểu tượng nằm đúng toạ độ (ghim mặc định neo ở đáy).
    <div className="relative grid h-12 w-12 translate-y-1/2 place-items-center">
      {!delivered && (
        <span className={clsx('absolute inset-1 rounded-full motion-safe:animate-ping', warning ? 'bg-gold/40' : 'bg-accent/35')} />
      )}
      <span
        className={clsx(
          'relative grid h-10 w-10 place-items-center rounded-full border-2 border-white text-white shadow-lg',
          delivered ? 'bg-success' : warning ? 'bg-gold' : 'bg-accent',
        )}
      >
        <StageIcon stage={stage} size={18} />
      </span>
    </div>
  );
}
