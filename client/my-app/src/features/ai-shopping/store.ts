import { useSyncExternalStore } from 'react';
import { toast } from 'sonner';

/**
 * Trạng thái phía trình duyệt cho tính năng AI: danh sách so sánh (tối đa 3) và sản phẩm vừa xem.
 * Lưu localStorage (bọc try/catch vì có thể bị chặn), đồng bộ giữa các component qua useSyncExternalStore.
 */

const COMPARE_KEY = 'vendaria.compare';
const RECENT_KEY = 'vendaria.recentViews';
export const COMPARE_MAX = 3;

export interface CompareItem {
  id: number;
  name: string;
  image: string | null;
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* trình duyệt chặn lưu trữ: vẫn dùng được trong phiên */
  }
}

// ─── So sánh ────────────────────────────────────────────────────────

let compare: CompareItem[] = read<CompareItem[]>(COMPARE_KEY, []);
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function setCompare(next: CompareItem[]) {
  compare = next;
  write(COMPARE_KEY, next);
  emit();
}

export const compareStore = {
  toggle(item: CompareItem) {
    if (compare.some((c) => c.id === item.id)) {
      setCompare(compare.filter((c) => c.id !== item.id));
      return;
    }
    if (compare.length >= COMPARE_MAX) {
      toast.info(`Chỉ so sánh tối đa ${COMPARE_MAX} sản phẩm. Bỏ bớt một sản phẩm để thêm mới.`);
      return;
    }
    setCompare([...compare, item]);
  },
  remove(id: number) {
    setCompare(compare.filter((c) => c.id !== id));
  },
  clear() {
    setCompare([]);
  },
};

export function useCompare() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => compare,
  );
}

// ─── Đã xem gần đây ─────────────────────────────────────────────────

export function recordView(id: number) {
  const list = read<number[]>(RECENT_KEY, []).filter((x) => x !== id);
  write(RECENT_KEY, [id, ...list].slice(0, 20));
}

export function recentViews(): number[] {
  return read<number[]>(RECENT_KEY, []).filter((x) => Number.isInteger(x) && x > 0);
}
