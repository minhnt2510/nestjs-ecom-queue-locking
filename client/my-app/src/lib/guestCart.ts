/**
 * Giỏ hàng khách vãng lai — lưu localStorage, gộp vào tài khoản khi đăng nhập.
 */
const KEY = 'guestCart';

export interface GuestCartItem {
  skuId: number;
  productId: number;
  quantity: number;
  price: number;
  stock: number;
  skuValue: string;
  name: string;
  image?: string;
  brandName?: string;
  shopId: number;
  shopName: string;
}

export function loadGuestCart(): GuestCartItem[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as GuestCartItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGuestCart(items: GuestCartItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // localStorage đầy / bị chặn — bỏ qua
  }
}

export function clearGuestCart() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // bỏ qua
  }
}
