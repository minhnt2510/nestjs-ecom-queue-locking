import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { errorMessage } from '../auth/AuthContext';
import {
  curatorControllerAddItem,
  curatorControllerClick,
  curatorControllerGetPublic,
  curatorControllerListPublic,
  curatorControllerMe,
  curatorControllerRegister,
  curatorControllerRemoveItem,
  curatorControllerReorder,
  curatorControllerUpdateItem,
  curatorControllerUpdateMe,
  manageCuratorControllerApprove,
  manageCuratorControllerList,
  manageCuratorControllerReject,
  manageCuratorControllerSuspend,
  type RegisterCuratorDto,
} from './hooks';

/** Curator: các API sinh bởi orval chưa có kiểu trả về → khai báo kiểu ở đây. */
export type CuratorStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export interface CuratorProduct {
  id: number;
  name: string;
  price: number;
  image: string | null;
  inStock: boolean;
  shopId: number | null;
  shopName: string | null;
}

export interface ShowcaseItem {
  id: number;
  productId: number;
  curatorNote: string | null;
  sortOrder: number;
  visible: boolean;
  product: CuratorProduct;
}

export interface CuratorProfile {
  id: number;
  userId: number;
  status: CuratorStatus;
  displayName: string;
  socialChannel: string | null;
  niche: string | null;
  bio: string | null;
  tier: number;
  maxShowcase: number;
  clickCount: number;
  rejectReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface CuratorStats {
  clicks: number;
  orders: number;
  gmv: number;
  conversionRate: number | null;
  commissionRate: number;
  estimatedCommission: number;
}

export interface MyCurator {
  profile: CuratorProfile | null;
  items: ShowcaseItem[];
  stats: CuratorStats | null;
}

export interface PublicCurator {
  id: number;
  displayName: string;
  niche: string | null;
  bio: string | null;
  socialChannel: string | null;
  tier: number;
  avatar: string | null;
  itemCount?: number;
  createdAt?: string;
  items?: ShowcaseItem[];
}

export interface AdminCurator extends CuratorProfile {
  user: { id: number; name: string; email: string; avatar: string | null };
  itemCount: number;
  orders: number;
  gmv: number;
}

export const CURATOR_STATUS_LABEL: Record<CuratorStatus, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Bị từ chối',
  SUSPENDED: 'Tạm khoá',
};

export const CURATOR_STATUS_CLASS: Record<CuratorStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-700',
  APPROVED: 'bg-emerald-50 text-emerald-700',
  REJECTED: 'bg-red-50 text-red-700',
  SUSPENDED: 'bg-gray-100 text-gray-600',
};

const MY_KEY = ['/curator/me'];

/** Chữ cái đại diện khi curator chưa có ảnh (bỏ qua ký tự như "[") */
export function curatorInitial(name: string) {
  return (name.match(/[\p{L}\p{N}]/u)?.[0] ?? '?').toUpperCase();
}

export function curatorProductHref(curatorId: number, productId: number) {
  return `/products/${productId}?ref=curator:${curatorId}`;
}

export function useMyCurator(enabled = true) {
  return useQuery({
    queryKey: MY_KEY,
    queryFn: async () => (await curatorControllerMe()).data as unknown as MyCurator,
    enabled,
  });
}

/** Các thao tác trên hồ sơ/tủ hàng của tôi; server trả về dữ liệu mới → cập nhật cache */
export function useCuratorActions() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: MY_KEY });
  const onError = (err: unknown) => toast.error(errorMessage(err));

  const register = useMutation({
    mutationFn: (dto: RegisterCuratorDto) => curatorControllerRegister(dto),
    onSuccess: () => {
      toast.success('Đã gửi hồ sơ, vui lòng chờ sàn duyệt');
      refresh();
    },
    onError,
  });
  const update = useMutation({
    mutationFn: (dto: Partial<RegisterCuratorDto>) => curatorControllerUpdateMe(dto),
    onSuccess: () => {
      toast.success('Đã lưu hồ sơ');
      refresh();
    },
    onError,
  });
  const addItem = useMutation({
    mutationFn: (dto: { productId: number; curatorNote?: string }) => curatorControllerAddItem(dto),
    onSuccess: () => {
      toast.success('Đã thêm vào tủ hàng');
      refresh();
    },
    onError,
  });
  const updateItem = useMutation({
    mutationFn: (v: { productId: number; curatorNote: string | null }) =>
      curatorControllerUpdateItem(v.productId, { curatorNote: v.curatorNote }),
    onSuccess: () => {
      toast.success('Đã lưu ghi chú');
      refresh();
    },
    onError,
  });
  const removeItem = useMutation({
    mutationFn: (productId: number) => curatorControllerRemoveItem(productId),
    onSuccess: refresh,
    onError,
  });
  const reorder = useMutation({
    mutationFn: (productIds: number[]) => curatorControllerReorder({ productIds }),
    onSuccess: refresh,
    onError,
  });
  return { register, update, addItem, updateItem, removeItem, reorder };
}

export function usePublicCurators() {
  return useQuery({
    queryKey: ['/curators'],
    queryFn: async () => (await curatorControllerListPublic()).data as unknown as PublicCurator[],
  });
}

export function usePublicCurator(id: number) {
  return useQuery({
    queryKey: ['/curators', id],
    queryFn: async () => (await curatorControllerGetPublic(id)).data as unknown as PublicCurator,
    enabled: Number.isFinite(id) && id > 0,
    retry: false,
  });
}

/** Ghi lượt xem/bấm tủ hàng — lỗi không ảnh hưởng người mua */
export function trackCuratorClick(id: number) {
  void curatorControllerClick(id).catch(() => undefined);
}

// ── Admin ────────────────────────────────────────────────────────────────

export function useAdminCurators(status: string) {
  return useQuery({
    queryKey: ['/manage/curators', status],
    queryFn: async () =>
      (await manageCuratorControllerList({ status })).data as unknown as AdminCurator[],
  });
}

export function useAdminCuratorActions() {
  const qc = useQueryClient();
  const done = (msg: string) => () => {
    toast.success(msg);
    qc.invalidateQueries({ queryKey: ['/manage/curators'] });
  };
  const onError = (err: unknown) => toast.error(errorMessage(err));
  return {
    approve: useMutation({ mutationFn: (id: number) => manageCuratorControllerApprove(id), onSuccess: done('Đã duyệt curator'), onError }),
    reject: useMutation({
      mutationFn: (v: { id: number; reason: string }) => manageCuratorControllerReject(v.id, { reason: v.reason }),
      onSuccess: done('Đã từ chối hồ sơ'),
      onError,
    }),
    suspend: useMutation({
      mutationFn: (v: { id: number; reason: string }) => manageCuratorControllerSuspend(v.id, { reason: v.reason }),
      onSuccess: done('Đã tạm khoá curator'),
      onError,
    }),
  };
}

// ── Quy kết đơn từ tủ hàng (ref=curator:<id>) ───────────────────────────

const REF_KEY = 'curatorRef:';
const REF_TTL = 7 * 86_400_000;

export function rememberCuratorRef(productId: number, ref: string | null) {
  const m = ref?.match(/^curator:(\d+)$/);
  if (!m) return;
  try {
    sessionStorage.setItem(REF_KEY + productId, JSON.stringify({ curatorId: Number(m[1]), at: Date.now() }));
  } catch {
    /* trình duyệt chặn lưu trữ: bỏ qua quy kết */
  }
}

export function curatorRefFor(productId: number): number | undefined {
  try {
    const raw = sessionStorage.getItem(REF_KEY + productId);
    if (!raw) return undefined;
    const v = JSON.parse(raw) as { curatorId: number; at: number };
    return Date.now() - v.at < REF_TTL ? v.curatorId : undefined;
  } catch {
    return undefined;
  }
}
