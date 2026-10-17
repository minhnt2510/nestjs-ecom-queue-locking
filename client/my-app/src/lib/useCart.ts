import { useCallback, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  cartControllerAddItem,
  cartControllerRemoveItem,
  cartControllerUpdateItem,
  getCartControllerGetCartQueryKey,
  useCartControllerGetCart,
} from '../api/hooks';
import { errorMessage, useAuth } from '../auth/AuthContext';
import {
  clearGuestCart,
  loadGuestCart,
  saveGuestCart,
  type GuestCartItem,
} from './guestCart';

/** Dạng xem giỏ hàng — vừa khớp dữ liệu server vừa dữ liệu guest. */
export interface CartItemView {
  id: number;
  quantity: number;
  /** % giảm từ khuyến mãi DISCOUNT/FLASH_SALE (server), guest = null */
  promotionPercent?: number | null;
  sku: {
    id: number;
    value: string;
    price: number;
    stock: number;
    images: unknown;
    product: {
      id: number;
      sku: string;
      translations: Array<{ name: string; language?: { code?: string } }>;
      brand: { translations: Array<{ name: string }> };
    };
  };
}

export interface CartGroupView {
  shopId: number;
  shopName: string;
  items: CartItemView[];
}

interface AddInput {
  skuId: number;
  quantity: number;
  /** GĐ7.6: thêm từ bài đăng của shop */
  refPostId?: number;
  /** Curator: thêm từ tủ hàng curator */
  refCuratorId?: number;
  /** Nguồn thêm giỏ từ feed/video (nhánh social). Chưa gửi lên server — API giỏ chỉ nhận refPostId. */
  sourceType?: 'DIRECT' | 'VIDEO' | 'STOREFRONT' | 'COMBO' | 'SHARED_LINK';
  sourceRefId?: number;
  curatorId?: number;
  /** snapshot cho giỏ khách (bỏ qua khi đã đăng nhập) */
  product?: {
    id: number;
    sku: string;
    createdById?: number | null;
    translations: Array<{ name: string; language?: { code?: string } }>;
    brand: { translations: Array<{ name: string }> };
  };
  sku?: { id: number; value: string; price: number; stock: number; images?: unknown };
}

function guestToView(item: GuestCartItem): CartItemView {
  return {
    id: item.skuId,
    quantity: item.quantity,
    sku: {
      id: item.skuId,
      value: item.skuValue,
      price: item.price,
      stock: item.stock,
      images: item.image ? [item.image] : [],
      product: {
        id: item.productId,
        sku: String(item.productId),
        translations: [{ name: item.name, language: { code: 'vi' } }],
        brand: { translations: item.brandName ? [{ name: item.brandName }] : [] },
      },
    },
  };
}

function buildGuestGroups(items: GuestCartItem[]): CartGroupView[] {
  const map = new Map<number, CartGroupView>();
  for (const item of items) {
    if (!map.has(item.shopId)) {
      map.set(item.shopId, { shopId: item.shopId, shopName: item.shopName, items: [] });
    }
    map.get(item.shopId)!.items.push(guestToView(item));
  }
  return [...map.values()];
}

/**
 * Giỏ hàng dùng chung:
 *  - Đã đăng nhập: dữ liệu server (react-query).
 *  - Khách: dữ liệu localStorage; khi đăng nhập sẽ được gộp (xem AuthContext).
 */
const EMPTY_GROUPS: CartGroupView[] = [];
export function useCart() {
  const { status, user } = useAuth();
  const authenticated = status === 'authenticated';
  // Chỉ gọi giỏ hàng server nếu không phải seller (seller không có quyền cart:read)
  const isCustomer = authenticated && user?.roleId !== 2;
  
  const queryClient = useQueryClient();
  const [guestItems, setGuestItems] = useState<GuestCartItem[]>(loadGuestCart);

  const serverQuery = useCartControllerGetCart({
    query: { select: (res) => res.data, enabled: isCustomer },
  });

  const invalidateServer = useCallback(() => {
    queryClient.invalidateQueries({
      queryKey: getCartControllerGetCartQueryKey(),
    });
  }, [queryClient]);

  const addMutation = useMutation({
    mutationFn: (input: { skuId: number; quantity: number; refPostId?: number; refCuratorId?: number }) =>
      cartControllerAddItem(input),
    onSuccess: () => {
      invalidateServer();
      toast.success('Đã thêm vào giỏ hàng');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, quantity }: { id: number; quantity: number }) =>
      cartControllerUpdateItem(id, { quantity }),
    onSuccess: invalidateServer,
    onError: (err) => toast.error(errorMessage(err)),
  });

  const removeMutation = useMutation({
    mutationFn: (id: number) => cartControllerRemoveItem(id),
    onSuccess: () => {
      invalidateServer();
      toast.success('Đã xóa khỏi giỏ hàng');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const updateGuest = (updater: (items: GuestCartItem[]) => GuestCartItem[]) => {
    setGuestItems((prev) => {
      const next = updater(prev);
      saveGuestCart(next);
      return next;
    });
  };

  const addItem = (input: AddInput) => {
    if (authenticated) {
      addMutation.mutate({
        skuId: input.skuId,
        quantity: input.quantity,
        ...(input.refPostId ? { refPostId: input.refPostId } : {}),
        ...(input.refCuratorId ? { refCuratorId: input.refCuratorId } : {}),
      });
      return;
    }
    updateGuest((prev) => {
      const existing = prev.find((i) => i.skuId === input.skuId);
      const stock = input.sku?.stock ?? existing?.stock ?? 1;
      if (existing) {
        const quantity = Math.min(existing.quantity + input.quantity, stock);
        return prev.map((i) => (i.skuId === input.skuId ? { ...i, quantity, stock } : i));
      }
      const product = input.product;
      const sku = input.sku;
      if (!product || !sku) return prev;
      const brandName = product.brand.translations[0]?.name;
      const name =
        product.translations.find((t) => t.language?.code === 'vi')?.name ??
        product.translations[0]?.name ??
        product.sku;
      const image = Array.isArray(sku.images)
        ? sku.images.find((s): s is string => typeof s === 'string')
        : undefined;
      return [
        ...prev,
        {
          skuId: input.skuId,
          productId: product.id,
          quantity: Math.min(input.quantity, sku.stock),
          price: sku.price,
          stock: sku.stock,
          skuValue: sku.value,
          name,
          image,
          brandName,
          shopId: product.createdById ?? 0,
          shopName: brandName ?? 'Sàn',
        },
      ];
    });
    toast.success('Đã thêm vào giỏ hàng');
  };

  const updateItem = (id: number, quantity: number) => {
    if (authenticated) {
      updateMutation.mutate({ id, quantity });
      return;
    }
    updateGuest((prev) =>
      prev.map((i) =>
        i.skuId === id
          ? { ...i, quantity: Math.min(Math.max(quantity, 1), i.stock) }
          : i,
      ),
    );
  };

  const removeItem = (id: number) => {
    if (authenticated) {
      removeMutation.mutate(id);
      return;
    }
    updateGuest((prev) => prev.filter((i) => i.skuId !== id));
    toast.success('Đã xóa khỏi giỏ hàng');
  };

  /** Xóa toàn bộ giỏ khách (sau khi gộp thành công). */
  const resetGuest = () => {
    setGuestItems([]);
    clearGuestCart();
  };

  const groups: CartGroupView[] = authenticated
    ? (serverQuery.data as CartGroupView[] | undefined) ?? EMPTY_GROUPS
    : buildGuestGroups(guestItems);

  const items = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const count = useMemo(() => items.reduce((s, i) => s + i.quantity, 0), [items]);
  const total = useMemo(
    () => items.reduce((s, i) => s + i.quantity * i.sku.price, 0),
    [items],
  );

  return {
    groups,
    items,
    count,
    total,
    isPending: authenticated ? serverQuery.isPending : false,
    addItem,
    updateItem,
    removeItem,
    resetGuest,
    guestItems,
  };
}
