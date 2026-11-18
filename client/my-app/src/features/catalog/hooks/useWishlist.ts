import { useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  getWishlistControllerFindAllQueryKey,
  useWishlistControllerFindAll,
  wishlistControllerAdd,
  wishlistControllerRemove,
} from '@/api/hooks';
import { useAuth } from '@/features/auth/context/AuthContext';
import { errorMessage } from '@/features/auth/context/AuthContext';

/** Trạng thái wishlist dùng chung — danh sách + kiểm tra + toggle. */
export function useWishlist() {
  const { status } = useAuth();
  const queryClient = useQueryClient();
  const authenticated = status === 'authenticated';

  const query = useWishlistControllerFindAll({
    query: { select: (res) => res.data, enabled: authenticated },
  });

  const items = useMemo(() => query.data ?? [], [query.data]);
  const productIds = useMemo(
    () => new Set(items.map((item) => item.productId)),
    [items],
  );

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: getWishlistControllerFindAllQueryKey(),
    });

  const addMutation = useMutation({
    mutationFn: (productId: number) => wishlistControllerAdd(productId),
    onSuccess: () => {
      invalidate();
      toast.success('Đã thêm vào danh sách yêu thích');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const removeMutation = useMutation({
    mutationFn: (productId: number) => wishlistControllerRemove(productId),
    onSuccess: () => {
      invalidate();
      toast.success('Đã xóa khỏi danh sách yêu thích');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const isWishlisted = (productId: number) => productIds.has(productId);
  const toggle = (productId: number) => {
    if (isWishlisted(productId)) {
      removeMutation.mutate(productId);
    } else {
      addMutation.mutate(productId);
    }
  };

  return {
    items,
    isWishlisted,
    toggle,
    busy: addMutation.isPending || removeMutation.isPending,
    isPending: query.isPending,
  };
}
