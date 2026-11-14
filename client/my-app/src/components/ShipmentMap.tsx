import React, { useEffect, useRef, useState } from 'react';
import { Truck, Store, MapPin, Navigation, Maximize2, Minimize2, Copy, Check, Clock } from 'lucide-react';
import { toast } from 'sonner';

declare const google: any;
declare global {
  interface Window {
    google?: any;
    gm_authFailure?: () => void;
  }
}

interface ShipmentMapProps {
  shippingAddress?: string | null;
  shopName?: string | null;
  shopLocation?: string | null;
  status?: string | null;
  trackingCode?: string | null;
}

// Tọa độ các trung tâm và xưởng thủ công nổi bật tại Việt Nam
const VIETNAM_LOCATIONS: Record<string, { lat: number; lng: number }> = {
  hanoi: { lat: 21.0285, lng: 105.8542 },
  dongda: { lat: 21.018, lng: 105.829 },
  caugiay: { lat: 21.036, lng: 105.79 },
  hcm: { lat: 10.7769, lng: 106.7009 },
  saigon: { lat: 10.7769, lng: 106.7009 },
  baoloc: { lat: 11.5478, lng: 107.8066 },
  lamdong: { lat: 11.9404, lng: 108.4583 },
  danang: { lat: 16.0544, lng: 108.2022 },
  hue: { lat: 16.4637, lng: 107.5909 },
  haiphong: { lat: 20.8449, lng: 106.6881 },
  cantho: { lat: 10.0452, lng: 105.7469 },
};

function resolveCoordsFromText(text: string, fallback: { lat: number; lng: number }) {
  const lower = (text || '').toLowerCase();
  if (lower.includes('bảo lộc') || lower.includes('bao loc') || lower.includes('lâm đồng') || lower.includes('lam dong'))
    return VIETNAM_LOCATIONS['baoloc'];
  if (lower.includes('đống đa') || lower.includes('dong da') || lower.includes('láng') || lower.includes('lang'))
    return VIETNAM_LOCATIONS['dongda'];
  if (lower.includes('cầu giấy') || lower.includes('cau giay')) return VIETNAM_LOCATIONS['caugiay'];
  if (lower.includes('hà nội') || lower.includes('ha noi')) return VIETNAM_LOCATIONS['hanoi'];
  if (lower.includes('hồ chí minh') || lower.includes('hcm') || lower.includes('sài gòn') || lower.includes('saigon'))
    return VIETNAM_LOCATIONS['hcm'];
  if (lower.includes('đà nẵng') || lower.includes('da nang')) return VIETNAM_LOCATIONS['danang'];
  if (lower.includes('huế') || lower.includes('hue')) return VIETNAM_LOCATIONS['hue'];
  if (lower.includes('hải phòng') || lower.includes('hai phong')) return VIETNAM_LOCATIONS['haiphong'];
  if (lower.includes('cần thơ') || lower.includes('can tho')) return VIETNAM_LOCATIONS['cantho'];
  return fallback;
}

function loadGoogleMapsScript(apiKey: string): Promise<any> {
  return new Promise((resolve, reject) => {
    if ((window as any).google?.maps?.Map) {
      return resolve((window as any).google.maps);
    }
    const scriptId = 'google-maps-js-sdk';
    const existingScript = document.getElementById(scriptId) as HTMLScriptElement;
    if (existingScript) {
      if ((window as any).google?.maps?.Map) {
        return resolve((window as any).google.maps);
      }
      existingScript.addEventListener('load', () => resolve((window as any).google.maps));
      existingScript.addEventListener('error', (e) => reject(e));
      return;
    }
    const script = document.createElement('script');
    script.id = scriptId;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=geometry`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if ((window as any).google?.maps) {
        resolve((window as any).google.maps);
      } else {
        reject(new Error('Google Maps script loaded but window.google.maps is undefined'));
      }
    };
    script.onerror = (e) => reject(e);
    document.head.appendChild(script);
  });
}

export function ShipmentMap({
  shippingAddress,
  shopName,
  shopLocation,
  status = 'IN_TRANSIT',
  trackingCode,
}: ShipmentMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';

  // Tính toán vị trí xe giao hàng theo tiến độ đơn hàng
  const progressPercent =
    status === 'DELIVERED'
      ? 1.0
      : status === 'DELIVERING' || status === 'OUT_FOR_DELIVERY'
        ? 0.85
        : status === 'IN_TRANSIT' || status === 'PENDING_DELIVERY'
          ? 0.55
          : 0.15;

  const originCoords = resolveCoordsFromText(shopLocation || shopName || 'Bảo Lộc, Lâm Đồng', {
    lat: 11.5478,
    lng: 107.8066,
  });
  const destCoords = resolveCoordsFromText(shippingAddress || '123 Đường Láng, Đống Đa, Hà Nội', {
    lat: 21.018,
    lng: 105.829,
  });

  const transitCoords = {
    lat: originCoords.lat + (destCoords.lat - originCoords.lat) * progressPercent,
    lng: originCoords.lng + (destCoords.lng - originCoords.lng) * progressPercent,
  };

  const copyTracking = () => {
    if (!trackingCode) return;
    navigator.clipboard.writeText(trackingCode);
    setCopied(true);
    toast.success('Đã sao chép mã vận đơn');
    setTimeout(() => setCopied(false), 2000);
  };

  useEffect(() => {
    if (!apiKey || !mapContainerRef.current) {
      setLoadError(!apiKey);
      return;
    }

    let isMounted = true;

    // Bắt lỗi xác thực Google Maps
    window.gm_authFailure = () => {
      console.warn('Google Maps auth failure: Falling back to interactive delivery route.');
      if (isMounted) {
        setLoadError(true);
      }
    };

    async function initMap() {
      try {
        const maps = await loadGoogleMapsScript(apiKey);

        if (!isMounted || !mapContainerRef.current) return;

        const map = new maps.Map(mapContainerRef.current, {
          center: transitCoords,
          zoom: 6,
          mapTypeControl: true,
          streetViewControl: false,
          fullscreenControl: false,
          zoomControl: true,
        });

        // 1. Origin Marker (Shop/Xưởng)
        new maps.Marker({
          position: originCoords,
          map,
          title: shopName || 'Xưởng chế tác',
        });

        // 2. Destination Marker (Điểm nhận hàng)
        new maps.Marker({
          position: destCoords,
          map,
          title: 'Điểm nhận hàng',
        });

        // 3. Transit Marker (Xe giao hàng)
        new maps.Marker({
          position: transitCoords,
          map,
          title: 'Vị trí kiện hàng hiện tại',
        });

        // 4. Polyline Tuyến đường
        const routeLine = new maps.Polyline({
          path: [originCoords, transitCoords, destCoords],
          geodesic: true,
          strokeColor: '#b91c1c',
          strokeOpacity: 0.8,
          strokeWeight: 3,
        });
        routeLine.setMap(map);

        // Fit bounds
        const bounds = new maps.LatLngBounds();
        bounds.extend(originCoords);
        bounds.extend(destCoords);
        map.fitBounds(bounds, { top: 50, right: 50, bottom: 50, left: 50 });

        if (isMounted) {
          setMapLoaded(true);
        }
      } catch (err: unknown) {
        console.warn('Google Maps could not load, using vector fallback preview:', err);
        if (isMounted) setLoadError(true);
      }
    }

    initMap();

    return () => {
      isMounted = false;
    };
  }, [apiKey, shippingAddress, shopName, shopLocation]);

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-line bg-paper shadow-xs transition-all ${
        isFullscreen ? 'fixed inset-4 z-50 rounded-2xl shadow-2xl' : 'w-full'
      }`}
    >
      {/* Map Canvas / Vector Route Fallback */}
      <div className="relative h-64 sm:h-72 w-full bg-paper-emit/50">
        <div
          ref={mapContainerRef}
          style={{ width: '100%', height: '100%', minHeight: '260px' }}
          className={`w-full ${loadError || !apiKey ? 'hidden' : 'block'}`}
        />

        {/* Loading Spinner */}
        {!mapLoaded && !loadError && apiKey && (
          <div className="absolute inset-0 flex items-center justify-center bg-paper-emit/60 z-[5]">
            <div className="flex flex-col items-center gap-2 text-ink-soft">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-accent border-t-transparent" />
              <span className="text-xs">Đang tải bản đồ vệ tinh Google Maps...</span>
            </div>
          </div>
        )}

        {/* Fallback SVG Interactive Delivery Route nếu offline hoặc lỗi load map */}
        {(loadError || !apiKey) && (
          <div className="relative h-full w-full bg-gradient-to-br from-paper-emit via-white to-paper p-6 flex flex-col justify-between overflow-hidden">
            <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#b91c1c_1px,transparent_1px)] [background-size:16px_16px]" />

            <div className="relative z-10 flex items-center justify-between text-xs font-semibold text-ink-soft">
              <span className="flex items-center gap-1.5 text-accent">
                <Navigation size={14} className="animate-pulse" />
                Lộ trình vận chuyển liên tỉnh
              </span>
              <span className="rounded-full bg-accent/10 text-accent px-2.5 py-0.5 text-[10px] font-bold">
                Trực quan thời gian thực
              </span>
            </div>

            {/* Sơ đồ hành trình trực quan */}
            <div className="relative z-10 my-auto py-4">
              <div className="relative flex items-center justify-between">
                {/* Đường nối */}
                <div className="absolute left-6 right-6 top-1/2 -translate-y-1/2 h-1 bg-line rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-ink via-accent to-accent-strong transition-all duration-700"
                    style={{ width: `${progressPercent * 100}%` }}
                  />
                </div>

                {/* Điểm 1: Xưởng / Kho gửi */}
                <div className="relative z-10 flex flex-col items-center">
                  <div className="h-10 w-10 rounded-full border-2 border-white bg-ink text-white shadow-md flex items-center justify-center">
                    <Store size={18} />
                  </div>
                  <span className="mt-2 text-xs font-bold text-ink text-center max-w-[120px] truncate">
                    {shopName || 'Xưởng chế tác'}
                  </span>
                  <span className="text-[10px] text-ink-soft">Điểm xuất phát</span>
                </div>

                {/* Điểm 2: Xe đang luân chuyển */}
                <div
                  className="relative z-10 flex flex-col items-center transition-all duration-500"
                  style={{ transform: `scale(${progressPercent > 0 && progressPercent < 1 ? 1.05 : 0.95})` }}
                >
                  <div className="h-12 w-12 rounded-full border-2 border-white bg-accent text-white shadow-lg flex items-center justify-center animate-bounce">
                    <Truck size={22} />
                  </div>
                  <span className="mt-2 text-xs font-bold text-accent">Đang trung chuyển</span>
                  <span className="text-[10px] text-ink-soft">Qua bưu cục vùng</span>
                </div>

                {/* Điểm 3: Người nhận */}
                <div className="relative z-10 flex flex-col items-center">
                  <div className="h-10 w-10 rounded-full border-2 border-white bg-paper text-accent border-accent shadow-md flex items-center justify-center">
                    <MapPin size={18} />
                  </div>
                  <span className="mt-2 text-xs font-bold text-ink text-center max-w-[130px] truncate">
                    {shippingAddress?.split(',')[0] || 'Địa chỉ nhận'}
                  </span>
                  <span className="text-[10px] text-ink-soft">Điểm giao hàng</span>
                </div>
              </div>
            </div>

            <div className="relative z-10 flex items-center justify-between text-[11px] text-ink-soft border-t border-line/60 pt-2">
              <span className="flex items-center gap-1">
                <Clock size={12} className="text-accent" />
                Thời gian giao dự kiến: <strong>24 – 48 giờ</strong>
              </span>
              <span>Đơn vị: <strong>VNPost Express</strong></span>
            </div>
          </div>
        )}

        {/* Floating Tracking Card trên góc bản đồ */}
        <div className="absolute top-3 left-3 z-10 rounded-lg border border-line/80 bg-white/95 p-3 shadow-md backdrop-blur-sm max-w-[280px]">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-2">
            <div className="flex items-center gap-1.5">
              <Truck size={14} className="text-accent" />
              <span className="text-xs font-bold text-ink">VNPost Express</span>
            </div>
            <span className="rounded bg-accent/10 px-1.5 py-0.2 text-[10px] font-bold text-accent">
              Vận chuyển nhanh
            </span>
          </div>

          <div className="mt-2 space-y-1 text-xs">
            <div className="flex items-center justify-between text-ink-soft">
              <span>Mã vận đơn:</span>
              <div className="flex items-center gap-1 font-mono font-bold text-ink">
                <span>{trackingCode || 'VN8942104'}</span>
                <button
                  type="button"
                  onClick={copyTracking}
                  className="rounded p-0.5 hover:bg-paper-hover text-ink-soft hover:text-ink transition-colors"
                  title="Sao chép mã"
                >
                  {copied ? <Check size={12} className="text-green-600" /> : <Copy size={12} />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-ink-soft">
              <span>Trạng thái:</span>
              <span className="font-semibold text-accent">
                {status === 'DELIVERED'
                  ? 'Giao hàng thành công'
                  : status === 'DELIVERING'
                    ? 'Đang phát cho người nhận'
                    : 'Đang trên đường giao'}
              </span>
            </div>
          </div>
        </div>

        {/* Nút phóng to / thu nhỏ */}
        <button
          type="button"
          onClick={() => setIsFullscreen(!isFullscreen)}
          className="absolute top-3 right-3 z-10 rounded-lg border border-line/80 bg-white/90 p-2 text-ink-soft shadow-md backdrop-blur-sm hover:bg-white hover:text-ink transition-all"
          title={isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}
        >
          {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
      </div>
    </div>
  );
}
