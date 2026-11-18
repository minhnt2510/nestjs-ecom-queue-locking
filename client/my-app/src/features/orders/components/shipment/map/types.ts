export type LatLng = google.maps.LatLngLiteral;

export interface ShipmentMapPlace {
  /** Tên trên ghim: tên shop / tên người nhận */
  name: string;
  address?: string | null;
  provinceCode?: string | null;
}
