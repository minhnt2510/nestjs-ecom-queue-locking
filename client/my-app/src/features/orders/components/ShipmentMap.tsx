/// <reference types="google.maps" />
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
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
  PackageCheck,
  Route,
  Store,
  TriangleAlert,
  Truck,
  Undo2,
} from 'lucide-react';
import {
  GOOGLE_MAP_ID,
  directionsLink,
  embedDirectionsUrl,
  embedPlaceUrl,
  geocodeAddress,
  isGoogleMapsUnavailable,
  loadGoogleMaps,
  subscribeGoogleMapsStatus,
  type GoogleMapsLibraries,
} from '../../../shared/lib/googleMaps';
import { computeJourney, type Journey, type JourneyShipment, type JourneyStage } from '../lib/shipmentJourney';
import {
  findProvinceInText,
  isLikelyStreetAddress,
  provinceByCode,
  zoneBetween,
  ZONE_LABEL,
  type VnProvince,
} from '../../../shared/lib/vnProvinces';
import { formatDateTime } from '../../../shared/lib/format';

type LatLng = google.maps.LatLngLiteral;

export interface ShipmentMapPlace {
  /** Tên trên ghim: tên shop / tên người nhận */
  name: string;
  address?: string | null;
  provinceCode?: string | null;
}

export interface ShipmentMapProps {
  orderStatus: string;
  orderCreatedAt: string;
  history?: ReadonlyArray<{ newStatus: string; createdAt: string }>;
  shipment?: (JourneyShipment & { provider: 'SELF' | 'SIM'; trackingCode: string | null }) | null;
  /** Cách giao mặc định của shop, dùng khi đơn chưa có vận đơn */
  shopProvider?: 'SELF' | 'SIM' | null;
  origin: ShipmentMapPlace;
  destination: ShipmentMapPlace;
}

const ACCENT = '#b31217';
const INK = '#211d19';
/** Tâm lãnh thổ — khi không xác định được tỉnh/thành của một đầu tuyến */
const VIETNAM_CENTER: LatLng = { lat: 16.0471, lng: 107.5 };
const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
/** Bản đồ JS chưa hiện sau thời gian này → hiện ngay Google Maps nhúng, bản JS vẫn thử tiếp ở nền. */
const EMBED_GRACE_MS = 2_500;
/** Bản đồ JS vẫn chưa hiện sau thời gian này (mạng chậm, bị chặn) → thôi thử, giữ bản nhúng. */
const SDK_TIMEOUT_MS = 15_000;

const TONE_ICON: Record<Journey['tone'], string> = {
  progress: 'bg-accent/10 text-accent',
  success: 'bg-success/10 text-success',
  warning: 'bg-amber-100 text-amber-700',
};
const TONE_CHIP: Record<Journey['tone'], string> = {
  progress: 'bg-accent-soft text-accent',
  success: 'bg-success/10 text-success',
  warning: 'bg-amber-50 text-amber-800',
};
const TONE_BAR: Record<Journey['tone'], string> = {
  progress: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-amber-500',
};

interface ResolvedPlace {
  name: string;
  /** Dòng địa chỉ hiển thị dưới bản đồ */
  label: string;
  /** Chuỗi gửi cho Google: địa chỉ + tỉnh/thành + quốc gia */
  query: string;
  /** Toạ độ ước tính theo tỉnh/thành (khi chưa geocode được địa chỉ chi tiết) */
  approx: LatLng;
  province?: VnProvince;
  known: boolean;
}

function resolvePlace(place: ShipmentMapPlace): ResolvedPlace {
  const address = place.address?.trim() ?? '';
  const province = provinceByCode(place.provinceCode) ?? findProvinceInText(address);
  const addProvince = province && findProvinceInText(address)?.code !== province.code ? province.name : null;
  const label = [address, addProvince].filter(Boolean).join(', ');
  // Địa chỉ gõ không rõ ràng (vd. "xzczxcx") thì Google không tìm ra → tìm theo tỉnh/thành để vẫn vẽ được tuyến.
  const searchable = address && (isLikelyStreetAddress(address) || !province) ? label : (province?.name ?? '');
  return {
    name: place.name,
    label: label || 'Chưa có địa chỉ',
    query: [searchable, 'Việt Nam'].filter(Boolean).join(', '),
    approx: province ? { lat: province.lat, lng: province.lng } : VIETNAM_CENTER,
    province,
    known: searchable !== '',
  };
}

const lerp = (a: LatLng, b: LatLng, t: number): LatLng => ({
  lat: a.lat + (b.lat - a.lat) * t,
  lng: a.lng + (b.lng - a.lng) * t,
});

function dayLabel(ms: number) {
  const d = new Date(ms);
  return `${WEEKDAYS[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function etaText(journey: Journey): string {
  if (journey.stage === 'DELIVERED') {
    return journey.deliveredAt ? `Đã giao ${formatDateTime(new Date(journey.deliveredAt))}` : 'Đã giao thành công';
  }
  if (!journey.eta) return journey.title;
  const from = dayLabel(journey.eta.from);
  const to = dayLabel(journey.eta.to);
  const prefix = journey.stage === 'FAILED' ? 'Giao lại dự kiến' : 'Dự kiến giao';
  return from === to ? `${prefix} ${from}` : `${prefix} ${from} – ${to}`;
}

function StageIcon({ stage, size }: { stage: JourneyStage; size: number }) {
  if (stage === 'DELIVERED') return <PackageCheck size={size} aria-hidden />;
  if (stage === 'FAILED') return <TriangleAlert size={size} aria-hidden />;
  if (stage === 'RETURNING' || stage === 'RETURNED') return <Undo2 size={size} aria-hidden />;
  if (stage === 'PREPARING' || stage === 'AWAITING_PICKUP') return <Store size={size} aria-hidden />;
  return <Truck size={size} aria-hidden />;
}

/** Giờ hiện tại, cập nhật định kỳ để kiện hàng trên bản đồ nhích theo thời gian vận chuyển. */
function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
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
  const courier = provider === 'SELF' ? 'Shop tự giao' : 'VNPost Express';
  const trackingCode = shipment?.trackingCode ?? null;
  const percent = Math.round(journey.progress * 100);

  const copyCode = () => {
    if (!trackingCode) return;
    navigator.clipboard?.writeText(trackingCode).then(
      () => {
        setCopied(true);
        toast.success('Đã sao chép mã vận đơn');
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
        aria-label="Theo dõi vận chuyển trên Google Maps"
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
                    title="Sao chép mã vận đơn"
                  >
                    {trackingCode}
                    {copied ? <Check size={12} className="text-success" aria-hidden /> : <Copy size={12} aria-hidden />}
                  </button>
                ) : (
                  <span>{shipment ? 'Đang cấp mã vận đơn…' : 'Chưa tạo vận đơn'}</span>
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
          {showEmbed && <GoogleEmbedMap src={embedSrc} title={`Google Maps: lộ trình từ ${from.name} tới ${to.name}`} />}
          {!jsActive && !showEmbed && <MapSkeleton />}

          <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5">
            {showEmbed ? (
              <div className="flex overflow-hidden rounded-lg border border-line bg-white/95 shadow-md backdrop-blur-sm" role="group" aria-label="Chế độ xem bản đồ">
                <ViewButton active={embedView === 'route'} onClick={() => setEmbedView('route')} icon={<Route size={14} aria-hidden />}>
                  Lộ trình
                </ViewButton>
                <ViewButton active={embedView === 'parcel'} onClick={() => setEmbedView('parcel')} icon={<Truck size={14} aria-hidden />}>
                  Kiện hàng
                </ViewButton>
              </div>
            ) : jsActive ? (
              <MapIconButton label="Định vị kiện hàng" onClick={() => setCenterRequest((n) => n + 1)}>
                <Crosshair size={16} aria-hidden />
              </MapIconButton>
            ) : null}
            <MapIconButton label={fullscreen ? 'Thu nhỏ bản đồ' : 'Xem toàn màn hình'} onClick={() => setFullscreen((v) => !v)}>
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
              aria-label="Tiến độ vận chuyển (ước tính)"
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
              {journey.detail} <span className="opacity-80">Vị trí kiện hàng được ước tính theo mốc vận đơn.</span>
            </p>
            {from.known && to.known && (
              <a
                href={directionsLink(from.query, to.query)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
              >
                Mở trong Google Maps <ExternalLink size={12} aria-hidden />
              </a>
            )}
          </div>
        </footer>
      </section>
    </>
  );
}

function MapIconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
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

function ViewButton({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: ReactNode; children: ReactNode }) {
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

function PlaceSummary({ icon, name, label, align = 'left' }: { icon: ReactNode; name: string; label: string; align?: 'left' | 'right' }) {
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

function MapSkeleton() {
  return (
    <div className="absolute inset-0 z-[5] grid place-items-center bg-paper-emit" role="status">
      <div className="absolute inset-0 animate-pulse bg-[radial-gradient(var(--line-strong)_1px,transparent_1px)] [background-size:18px_18px] opacity-70" />
      <div className="relative flex flex-col items-center gap-2 rounded-xl bg-white/90 px-4 py-3 text-ink-soft shadow-sm">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-accent border-t-transparent" />
        <span className="text-xs font-medium">Đang tải bản đồ Google Maps…</span>
      </div>
    </div>
  );
}

/** Google Maps nhúng (không cần khoá API). */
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

function PlaceMarker({ kind, label }: { kind: 'origin' | 'destination'; label: string }) {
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

function ParcelMarker({ stage }: { stage: JourneyStage }) {
  const delivered = stage === 'DELIVERED';
  const warning = stage === 'FAILED' || stage === 'RETURNING' || stage === 'RETURNED';
  return (
    // Dịch xuống nửa chiều cao để tâm biểu tượng nằm đúng toạ độ (ghim mặc định neo ở đáy).
    <div className="relative grid h-12 w-12 translate-y-1/2 place-items-center">
      {!delivered && (
        <span className={clsx('absolute inset-1 rounded-full motion-safe:animate-ping', warning ? 'bg-amber-400/40' : 'bg-accent/35')} />
      )}
      <span
        className={clsx(
          'relative grid h-10 w-10 place-items-center rounded-full border-2 border-white text-white shadow-lg',
          delivered ? 'bg-success' : warning ? 'bg-amber-500' : 'bg-accent',
        )}
      >
        <StageIcon stage={stage} size={18} />
      </span>
    </div>
  );
}

const dashIcon = (offset: number): google.maps.IconSequence => ({
  icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, strokeColor: INK, strokeWeight: 2, scale: 3 },
  offset: `${offset}px`,
  repeat: '16px',
});

interface Overlays {
  origin: google.maps.marker.AdvancedMarkerElement;
  destination: google.maps.marker.AdvancedMarkerElement;
  parcel: google.maps.marker.AdvancedMarkerElement;
  travelled: google.maps.Polyline;
  remaining: google.maps.Polyline;
}

interface GoogleJsMapProps {
  originName: string;
  originQuery: string;
  originApprox: LatLng;
  destinationName: string;
  destinationQuery: string;
  destinationApprox: LatLng;
  progress: number;
  stage: JourneyStage;
  centerRequest: number;
  /** Ẩn (vẫn tải ở nền) cho tới khi tile đầu tiên hiện — lúc đó khoá chắc chắn được Google chấp nhận */
  visible: boolean;
  onReady: () => void;
  onTimeout: () => void;
}

/** Bản đồ Maps JavaScript API: Advanced Markers + tuyến geodesic (phần đã đi liền nét, phần còn lại nét đứt). */
function GoogleJsMap({
  originName,
  originQuery,
  originApprox,
  destinationName,
  destinationQuery,
  destinationApprox,
  progress,
  stage,
  centerRequest,
  visible,
  onReady,
  onTimeout,
}: GoogleJsMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const overlaysRef = useRef<Overlays | null>(null);
  const parcelRef = useRef<LatLng | null>(null);
  const tilesReadyRef = useRef(false);
  const [libs, setLibs] = useState<GoogleMapsLibraries | null>(null);
  const [tilesReady, setTilesReady] = useState(false);
  const [geocoded, setGeocoded] = useState<{ key: string; origin: LatLng | null; destination: LatLng | null } | null>(null);
  const [markerNodes] = useState(() => ({
    origin: document.createElement('div'),
    destination: document.createElement('div'),
    parcel: document.createElement('div'),
  }));

  // Toạ độ geocode từ địa chỉ chi tiết; chưa có thì dùng toạ độ trung tâm tỉnh/thành.
  const geoKey = `${originQuery}|${destinationQuery}`;
  const geocodeDone = geocoded?.key === geoKey;
  const start = (geocodeDone && geocoded.origin) || originApprox;
  const end = (geocodeDone && geocoded.destination) || destinationApprox;
  const { lat: startLat, lng: startLng } = start;
  const { lat: endLat, lng: endLng } = end;

  useEffect(() => {
    let alive = true;
    // Lỗi tải script hoặc khoá bị từ chối: loader báo cho ShipmentMap để chuyển sang bản nhúng.
    loadGoogleMaps().then(
      (loaded) => {
        if (alive) setLibs(loaded);
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!libs || !el) return;
    const map =
      mapRef.current ??
      new libs.maps.Map(el, {
        mapId: GOOGLE_MAP_ID,
        center: VIETNAM_CENTER,
        zoom: 5,
        disableDefaultUI: true,
        zoomControl: true,
        clickableIcons: false,
        gestureHandling: 'cooperative',
      });
    mapRef.current = map;
    const listener = map.addListener('tilesloaded', () => {
      tilesReadyRef.current = true;
      listener.remove();
      setTilesReady(true);
      onReady();
    });
    const timer = window.setTimeout(() => {
      if (!tilesReadyRef.current) onTimeout();
    }, SDK_TIMEOUT_MS);
    return () => {
      listener.remove();
      window.clearTimeout(timer);
    };
  }, [libs, onReady, onTimeout]);

  // Geocode sau khi tile đã hiện (khoá được Google chấp nhận) để khoá bị từ chối không gửi thêm yêu cầu thừa.
  useEffect(() => {
    if (!libs || !tilesReady) return;
    let alive = true;
    const key = `${originQuery}|${destinationQuery}`;
    Promise.all([geocodeAddress(libs, originQuery), geocodeAddress(libs, destinationQuery)]).then(([o, d]) => {
      if (alive) setGeocoded({ key, origin: o, destination: d });
    });
    return () => {
      alive = false;
    };
  }, [libs, tilesReady, originQuery, destinationQuery]);

  // Ghim và tuyến đường: tạo một lần, các effect sau chỉ cập nhật vị trí.
  useEffect(() => {
    const map = mapRef.current;
    if (!libs || !map) return;
    const { AdvancedMarkerElement } = libs.marker;
    const overlays: Overlays = {
      origin: new AdvancedMarkerElement({ map, content: markerNodes.origin, zIndex: 1 }),
      destination: new AdvancedMarkerElement({ map, content: markerNodes.destination, zIndex: 2 }),
      parcel: new AdvancedMarkerElement({
        map,
        content: markerNodes.parcel,
        zIndex: 3,
        title: 'Vị trí kiện hàng (ước tính theo mốc vận đơn)',
      }),
      travelled: new libs.maps.Polyline({ map, geodesic: true, strokeColor: ACCENT, strokeOpacity: 0.95, strokeWeight: 5, zIndex: 2 }),
      remaining: new libs.maps.Polyline({ map, geodesic: true, strokeOpacity: 0, icons: [dashIcon(0)], zIndex: 1 }),
    };
    overlaysRef.current = overlays;
    return () => {
      overlaysRef.current = null;
      overlays.origin.map = null;
      overlays.destination.map = null;
      overlays.parcel.map = null;
      overlays.travelled.setMap(null);
      overlays.remaining.setMap(null);
    };
  }, [libs, markerNodes]);

  useEffect(() => {
    const overlays = overlaysRef.current;
    if (!libs || !overlays) return;
    const a = { lat: startLat, lng: startLng };
    const b = { lat: endLat, lng: endLng };
    const parcel = libs.geometry.spherical.interpolate(a, b, progress).toJSON();
    parcelRef.current = parcel;
    overlays.origin.position = a;
    overlays.origin.title = `Xưởng gửi hàng: ${originName}`;
    overlays.destination.position = b;
    overlays.destination.title = `Nơi nhận: ${destinationName}`;
    overlays.parcel.position = parcel;
    overlays.travelled.setPath([a, parcel]);
    overlays.remaining.setPath([parcel, b]);
  }, [libs, startLat, startLng, endLat, endLng, progress, originName, destinationName]);

  // Khung nhìn bao trọn tuyến — chỉ khi đổi điểm đầu/cuối, để bản đồ không nhảy mỗi lần kiện hàng nhích.
  useEffect(() => {
    const map = mapRef.current;
    if (!libs || !map) return;
    const a = { lat: startLat, lng: startLng };
    const b = { lat: endLat, lng: endLng };
    if (libs.geometry.spherical.computeDistanceBetween(a, b) < 3_000) {
      map.setCenter(a);
      map.setZoom(13);
      return;
    }
    const bounds = new libs.core.LatLngBounds();
    bounds.extend(a);
    bounds.extend(b);
    map.fitBounds(bounds, 72);
  }, [libs, startLat, startLng, endLat, endLng]);

  // Nét đứt chạy về phía người nhận khi hàng đang trên đường.
  const moving = stage === 'PICKED_UP' || stage === 'IN_TRANSIT';
  useEffect(() => {
    const overlays = overlaysRef.current;
    if (!libs || !overlays || !moving) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let step = 0;
    const timer = window.setInterval(() => {
      step = (step + 1) % 16;
      overlays.remaining.setOptions({ icons: [dashIcon(step)] });
    }, 90);
    return () => window.clearInterval(timer);
  }, [libs, moving]);

  useEffect(() => {
    const map = mapRef.current;
    const parcel = parcelRef.current;
    if (!centerRequest || !map || !parcel) return;
    map.panTo(parcel);
    map.setZoom(Math.max(map.getZoom() ?? 6, 11));
  }, [centerRequest]);

  return (
    <>
      <div
        ref={containerRef}
        aria-hidden={!visible}
        className={clsx('absolute inset-0 transition-opacity duration-300', visible ? 'opacity-100' : 'pointer-events-none opacity-0')}
      />
      {createPortal(<PlaceMarker kind="origin" label={originName} />, markerNodes.origin)}
      {createPortal(<PlaceMarker kind="destination" label={destinationName} />, markerNodes.destination)}
      {createPortal(<ParcelMarker stage={stage} />, markerNodes.parcel)}
      {visible && !geocodeDone && (
        <span className="absolute bottom-3 left-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[11px] font-medium text-ink-soft shadow">
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-accent border-t-transparent" />
          Đang định vị địa chỉ…
        </span>
      )}
    </>
  );
}
