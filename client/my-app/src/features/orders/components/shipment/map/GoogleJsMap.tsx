import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import {
  GOOGLE_MAP_ID,
  geocodeAddress,
  loadGoogleMaps,
  type GoogleMapsLibraries,
} from '@/lib/googleMaps';
import { type JourneyStage } from '@/features/orders/utils/shipmentJourney';
import { ACCENT, INK, VIETNAM_CENTER, SDK_TIMEOUT_MS } from '@/features/orders/components/shipment/map/mapTheme';
import { PlaceMarker, ParcelMarker } from '@/features/orders/components/shipment/map/MapControls';
import type { LatLng } from '@/features/orders/components/shipment/map/types';
import { tr } from '@/lib/i18n';

export const dashIcon = (offset: number): google.maps.IconSequence => ({
  icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, strokeColor: INK, strokeWeight: 2, scale: 3 },
  offset: `${offset}px`,
  repeat: '16px',
});

export interface Overlays {
  origin: google.maps.marker.AdvancedMarkerElement;
  destination: google.maps.marker.AdvancedMarkerElement;
  parcel: google.maps.marker.AdvancedMarkerElement;
  travelled: google.maps.Polyline;
  remaining: google.maps.Polyline;
}

export interface GoogleJsMapProps {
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
export /** Bản đồ Maps JavaScript API: Advanced Markers + tuyến geodesic (phần đã đi liền nét, phần còn lại nét đứt). */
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
        title: tr('orders.vi_tri_kien_hang_uoc_tinh'),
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
    overlays.origin.title = tr('orders.xuong_gui_hang', { originName: originName });
    overlays.destination.position = b;
    overlays.destination.title = tr('orders.noi_nhan', { destinationName: destinationName });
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
          {tr('orders.dang_dinh_vi_dia_chi')}
        </span>
      )}
    </>
  );
}
