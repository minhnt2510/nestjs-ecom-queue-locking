import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  cartControllerAddItem,
  cartControllerRemoveItem,
  cartControllerUpdateItem,
  getCartControllerGetCartQueryKey,
  useCartControllerGetCart,
} from '@/api/hooks';
import { errorMessage, useAuth } from '@/features/auth/context/AuthContext';
import {
  clearGuestCart,
  loadGuestCart,
  saveGuestCart,
  type GuestCartItem,
} from '@/features/checkout/utils/guestCart';
import { getProductFallbackImage } from '@/components/common/ProductImage';
import { tr } from '@/lib/i18n';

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
    image: string | null;
    product: {
      id: number;
      name: string;
      brand: { name: string } | null;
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
  /** snapshot cho giỏ khách (bỏ qua khi đã đăng nhập) */
  product?: {
    id: number;
    name: string;
    sellerId?: number | null;
    brand: { name: string } | null;
  };
  sku?: { id: number; value: string; price: number; stock: number; image?: string | null };
}

function guestToView(item: GuestCartItem): CartItemView {
  const img = (item.image && item.image.trim()) ? item.image.trim() : getProductFallbackImage(item.name);
  return {
    id: item.skuId,
    quantity: item.quantity,
    sku: {
      id: item.skuId,
      value: item.skuValue,
      price: item.price,
      stock: item.stock,
      image: img,
      product: {
        id: item.productId,
        name: item.name,
        brand: item.brandName ? { name: item.brandName } : null,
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
  const isCustomer = authenticated && user?.role !== 'SELLER';
  
  const navigate = useNavigate();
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
    mutationFn: (input: { skuId: number; quantity: number }) =>
      cartControllerAddItem(input),
    onSuccess: () => {
      invalidateServer();
      toast.success(tr('checkout.da_them_vao_gio_hang'));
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
      toast.success(tr('checkout.da_xoa_khoi_gio_hang'));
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
    if (!authenticated) {
      toast.info('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng');
      navigate('/login', { state: { from: window.location.pathname } });
      return;
    }
    addMutation.mutate({
      skuId: input.skuId,
      quantity: input.quantity,
    });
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
    toast.success(tr('checkout.da_xoa_khoi_gio_hang'));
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
