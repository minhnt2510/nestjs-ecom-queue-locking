/// <reference types="google.maps" />
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

declare global {
  interface Window {
    /** Google gọi khi khoá API bị từ chối: chưa bật billing, sai HTTP referrer, chưa bật Maps JavaScript API… */
    gm_authFailure?: () => void;
  }
}

const API_KEY = String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();

/** Advanced Markers cần Map ID; `DEMO_MAP_ID` là Map ID Google cấp sẵn cho môi trường phát triển. */
export const GOOGLE_MAP_ID = String(import.meta.env.VITE_GOOGLE_MAPS_MAP_ID ?? '').trim() || 'DEMO_MAP_ID';

export interface GoogleMapsLibraries {
  core: google.maps.CoreLibrary;
  maps: google.maps.MapsLibrary;
  marker: google.maps.MarkerLibrary;
  geometry: google.maps.GeometryLibrary;
  geocoding: google.maps.GeocodingLibrary;
}

let unavailable = API_KEY === '';
let loading: Promise<GoogleMapsLibraries> | null = null;
const listeners = new Set<() => void>();

function markUnavailable() {
  if (unavailable) return;
  unavailable = true;
  listeners.forEach((notify) => notify());
}

/**
 * Maps JavaScript API không dùng được trong lần tải trang này (thiếu khoá, khoá bị Google từ chối, script lỗi).
 * Khi đó bản đồ chuyển sang Google Maps nhúng (không cần khoá).
 */
export function isGoogleMapsUnavailable(): boolean {
  return unavailable;
}

/** `subscribe` cho useSyncExternalStore: báo khi API chuyển sang không dùng được. */
export function subscribeGoogleMapsStatus(notify: () => void): () => void {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

/** Tải Maps JavaScript API một lần cho cả ứng dụng bằng loader chính thức (`importLibrary`, tải bất đồng bộ). */
export function loadGoogleMaps(): Promise<GoogleMapsLibraries> {
  if (unavailable) return Promise.reject(new Error('Google Maps JavaScript API không khả dụng'));
  if (!loading) {
    window.gm_authFailure = markUnavailable;
    setOptions({ key: API_KEY, v: 'weekly', language: 'vi', region: 'VN' });
    loading = Promise.all([
      importLibrary('core'),
      importLibrary('maps'),
      importLibrary('marker'),
      importLibrary('geometry'),
      importLibrary('geocoding'),
    ]).then(
      ([core, maps, marker, geometry, geocoding]) => ({ core, maps, marker, geometry, geocoding }),
      (error: unknown) => {
        markUnavailable();
        throw error;
      },
    );
  }
  return loading;
}

const geocoded = new Map<string, Promise<google.maps.LatLngLiteral | null>>();

/** Toạ độ của một địa chỉ (nhớ kết quả trong phiên); null nếu không tìm thấy hoặc chưa bật Geocoding API. */
export function geocodeAddress(libs: GoogleMapsLibraries, address: string): Promise<google.maps.LatLngLiteral | null> {
  const key = address.trim().toLowerCase();
  if (!key) return Promise.resolve(null);
  let pending = geocoded.get(key);
  if (!pending) {
    pending = new libs.geocoding.Geocoder()
      .geocode({ address, region: 'vn' })
      .then(({ results }) => results[0]?.geometry.location.toJSON() ?? null)
      .catch(() => null);
    geocoded.set(key, pending);
  }
  return pending;
}

const enc = encodeURIComponent;

/** Google Maps nhúng (không cần khoá API): chỉ đường từ `origin` tới `destination`. */
export function embedDirectionsUrl(origin: string, destination: string): string {
  return `https://maps.google.com/maps?saddr=${enc(origin)}&daddr=${enc(destination)}&hl=vi&output=embed`;
}

/** Google Maps nhúng ghim một toạ độ. */
export function embedPlaceUrl(point: google.maps.LatLngLiteral, zoom = 10): string {
  return `https://maps.google.com/maps?q=${point.lat.toFixed(5)},${point.lng.toFixed(5)}&z=${zoom}&hl=vi&output=embed`;
}

/** Mở chỉ đường trên Google Maps (Maps URLs chính thức, không cần khoá). */
export function directionsLink(origin: string, destination: string): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${enc(origin)}&destination=${enc(destination)}&travelmode=driving`;
}
