/// <reference types="google.maps" />
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import clsx from 'clsx';
import { toast } from 'sonner';
import {
  Check,
  Clock,
  Copy,
  Crosshair,
  ExternalLink,
  House,
  Maximize2,
  Minimize2,
  Route,
  Store,
  Truck
} from 'lucide-react';
import {
  directionsLink,
  embedDirectionsUrl,
  embedPlaceUrl,
  isGoogleMapsUnavailable,
  subscribeGoogleMapsStatus
} from '@/lib/googleMaps';
import { computeJourney, type JourneyShipment } from '@/features/orders/utils/shipmentJourney';
import {
  zoneBetween,
  ZONE_LABEL
} from '@/constants/vnProvinces';
import { EMBED_GRACE_MS, TONE_ICON, TONE_CHIP, TONE_BAR } from "@/features/orders/components/shipment/map/mapTheme";
import { resolvePlace, lerp, etaText, StageIcon, useNow } from "@/features/orders/components/shipment/map/mapUtils";
import { MapIconButton, ViewButton, PlaceSummary, MapSkeleton, GoogleEmbedMap } from "@/features/orders/components/shipment/map/MapControls";
import { GoogleJsMap } from "@/features/orders/components/shipment/map/GoogleJsMap";
import type { ShipmentMapPlace } from '@/features/orders/components/shipment/map/types';
import { tr } from '@/lib/i18n';

export type { ShipmentMapPlace };

export interface ShipmentMapProps {
  orderStatus: string;
  orderCreatedAt: string;
  history?: ReadonlyArray<{ status: string; createdAt: string }>;
  shipment?: (JourneyShipment & { provider: 'SELF' | 'SIM'; trackingCode: string | null }) | null;
  /** Cách giao mặc định của shop, dùng khi đơn chưa có vận đơn */
  shopProvider?: 'SELF' | 'SIM' | null;
  origin: ShipmentMapPlace;
  destination: ShipmentMapPlace;
}

/**
 * Bản đồ theo dõi đơn hàng: ghim xưởng gửi, ghim nơi nhận, kiện hàng trên tuyến và ngày giao dự kiến.
 * Dùng Maps JavaScript API khi khoá hợp lệ; khoá bị Google từ chối (vd. project chưa bật billing) hoặc
 * không có khoá thì tự chuyển sang Google Maps nhúng — vẫn là bản đồ Google thật, có chỉ đường.
 */
export function ShipmentMap({
  orderStatus,
  orderCreatedAt,
  history,
  shipment,
  shopProvider,
  origin,
  destination,
}: ShipmentMapProps) {
  const now = useNow(60_000);
  const from = resolvePlace(origin);
  const to = resolvePlace(destination);
  const zone = zoneBetween(from.province, to.province);
  const journey = computeJourney({ orderStatus, orderCreatedAt, history, shipment, zone, now });

  // Bản JS (ghim tuỳ biến, tuyến đường) khi khoá hợp lệ; trong lúc chờ Google xác thực khoá, quá EMBED_GRACE_MS
  // thì hiện bản nhúng để người mua không phải nhìn khung tải. Bản JS hiện lên thay khi tile đã tải xong.
  const sdkUnavailable = useSyncExternalStore(subscribeGoogleMapsStatus, isGoogleMapsUnavailable);
  const [sdkTimedOut, setSdkTimedOut] = useState(false);
  const [jsReady, setJsReady] = useState(false);
  const [graceOver, setGraceOver] = useState(false);
  const handleSdkTimeout = useCallback(() => setSdkTimedOut(true), []);
  const handleJsReady = useCallback(() => setJsReady(true), []);
  useEffect(() => {
    const timer = window.setTimeout(() => setGraceOver(true), EMBED_GRACE_MS);
    return () => window.clearTimeout(timer);
  }, []);
  const mountJs = !sdkUnavailable && !sdkTimedOut;
  const jsActive = mountJs && jsReady;
  const showEmbed = !jsActive && (!mountJs || graceOver);

  const [embedView, setEmbedView] = useState<'route' | 'parcel'>('route');
  const [centerRequest, setCenterRequest] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [fullscreen]);

  const provider = shipment?.provider ?? shopProvider ?? 'SIM';
  const courier = provider === 'SELF' ? tr('orders.shop_tu_giao') : 'VNPost Express';
  const trackingCode = shipment?.trackingCode ?? null;
  const percent = Math.round(journey.progress * 100);

  const copyCode = () => {
    if (!trackingCode) return;
    navigator.clipboard?.writeText(trackingCode).then(
      () => {
        setCopied(true);
        toast.success(tr('orders.da_sao_chep_ma_van_don'));
        window.setTimeout(() => setCopied(false), 1800);
      },
      () => toast.error('Không sao chép được mã vận đơn'),
    );
  };

  const parcelApprox = lerp(from.approx, to.approx, journey.progress);
  const embedSrc =
    embedView === 'parcel'
      ? embedPlaceUrl(parcelApprox, journey.progress > 0 && journey.progress < 1 ? 9 : 12)
      : from.known && to.known
        ? embedDirectionsUrl(from.query, to.query)
        : embedPlaceUrl(to.known ? to.approx : from.approx, 12);

  return (
    <>
      {fullscreen && (
        <div className="fixed inset-0 z-[80] bg-ink/60 backdrop-blur-sm" onClick={() => setFullscreen(false)} aria-hidden />
      )}
      <section
        aria-label={tr('orders.theo_doi_van_chuyen_tren_google')}
        className={clsx(
          'overflow-hidden rounded-xl border border-line bg-white',
          fullscreen ? 'fixed inset-3 z-[90] flex flex-col shadow-2xl sm:inset-6' : 'relative',
        )}
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className={clsx('grid h-10 w-10 shrink-0 place-items-center rounded-full', TONE_ICON[journey.tone])}>
              <StageIcon stage={journey.stage} size={19} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-ink">{journey.title}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-soft">
                <span className="font-semibold text-ink">{courier}</span>
                <span aria-hidden>·</span>
                {trackingCode ? (
                  <button
                    type="button"
                    onClick={copyCode}
                    className="inline-flex items-center gap-1 font-mono font-semibold text-ink transition-colors hover:text-accent"
                    title={tr('orders.sao_chep_ma_van_don')}
                  >
                    {trackingCode}
                    {copied ? <Check size={12} className="text-success" aria-hidden /> : <Copy size={12} aria-hidden />}
                  </button>
                ) : (
                  <span>{shipment ? tr('orders.dang_cap_ma_van_don') : tr('orders.chua_tao_van_don')}</span>
                )}
                <span aria-hidden>·</span>
                <span>{ZONE_LABEL[zone]}</span>
              </p>
            </div>
          </div>
          <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold', TONE_CHIP[journey.tone])}>
            <Clock size={13} aria-hidden />
            {etaText(journey)}
          </span>
        </header>

        <div className={clsx('relative w-full bg-paper-emit', fullscreen ? 'min-h-0 flex-1' : 'h-[320px] sm:h-[380px]')}>
          {mountJs && (
            <GoogleJsMap
              originName={from.name}
              originQuery={from.query}
              originApprox={from.approx}
              destinationName={to.name}
              destinationQuery={to.query}
              destinationApprox={to.approx}
              progress={journey.progress}
              stage={journey.stage}
              centerRequest={centerRequest}
              visible={jsActive}
              onReady={handleJsReady}
              onTimeout={handleSdkTimeout}
            />
          )}
          {showEmbed && <GoogleEmbedMap src={embedSrc} title={tr('orders.google_maps_lo_trinh_tu_toi', { name: from.name, name2: to.name })} />}
          {!jsActive && !showEmbed && <MapSkeleton />}

          <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5">
            {showEmbed ? (
              <div className="flex overflow-hidden rounded-lg border border-line bg-white/95 shadow-md backdrop-blur-sm" role="group" aria-label={tr('orders.che_do_xem_ban_do')}>
                <ViewButton active={embedView === 'route'} onClick={() => setEmbedView('route')} icon={<Route size={14} aria-hidden />}>
                  {tr('orders.lo_trinh')}
                </ViewButton>
                <ViewButton active={embedView === 'parcel'} onClick={() => setEmbedView('parcel')} icon={<Truck size={14} aria-hidden />}>
                  {tr('orders.kien_hang')}
                </ViewButton>
              </div>
            ) : jsActive ? (
              <MapIconButton label={tr('orders.dinh_vi_kien_hang')} onClick={() => setCenterRequest((n) => n + 1)}>
                <Crosshair size={16} aria-hidden />
              </MapIconButton>
            ) : null}
            <MapIconButton label={fullscreen ? tr('orders.thu_nho_ban_do') : tr('orders.xem_toan_man_hinh')} onClick={() => setFullscreen((v) => !v)}>
              {fullscreen ? <Minimize2 size={16} aria-hidden /> : <Maximize2 size={16} aria-hidden />}
            </MapIconButton>
          </div>
        </div>

        <footer className="border-t border-line px-4 py-3">
          <div className="flex items-center gap-3">
            <PlaceSummary icon={<Store size={15} aria-hidden />} name={from.name} label={from.label} />
            <div
              className="relative h-1.5 min-w-16 flex-1 rounded-full bg-line"
              role="progressbar"
              aria-label={tr('orders.tien_do_van_chuyen_uoc_tinh')}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              <span
                className={clsx('absolute inset-y-0 left-0 rounded-full transition-[width] duration-700', TONE_BAR[journey.tone])}
                style={{ width: `${percent}%` }}
              />
              <span
                className={clsx(
                  'absolute top-1/2 grid h-6 w-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white text-white shadow transition-[left] duration-700',
                  TONE_BAR[journey.tone],
                )}
                style={{ left: `${percent}%` }}
              >
                <StageIcon stage={journey.stage} size={12} />
              </span>
            </div>
            <PlaceSummary icon={<House size={15} aria-hidden />} name={to.name} label={to.label} align="right" />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-soft">
            <p>
              {journey.detail} <span className="opacity-80">{tr('orders.vi_tri_kien_hang_duoc_uoc')}</span>
            </p>
            {from.known && to.known && (
              <a
                href={directionsLink(from.query, to.query)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
              >
                {tr('orders.mo_trong_google_maps')} <ExternalLink size={12} aria-hidden />
              </a>
            )}
          </div>
        </footer>
      </section>
    </>
  );
}
