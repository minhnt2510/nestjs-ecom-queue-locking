import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { errorMessage, useAuth } from '../auth/AuthContext';
import {
  stockSubscriptionControllerMine,
  stockSubscriptionControllerSubscribe,
  stockSubscriptionControllerUnsubscribe,
} from '../api/hooks';
import { Button } from './ui/Button';

/** GĐ5.9: phân loại hết hàng — người mua đăng ký nhận thông báo khi shop nhập lại. */
export function BackInStockButton({ skuId }: { skuId: number }) {
  const { status } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const authed = status === 'authenticated';
  const mine = useQuery({
    queryKey: ['/stock-subscriptions', skuId],
    queryFn: () => stockSubscriptionControllerMine({ skuIds: String(skuId) }).then((r) => r.data.skuIds),
    enabled: authed,
  });
  const subscribed = !!mine.data?.includes(skuId);
  const toggle = useMutation({
    mutationFn: () => (subscribed ? stockSubscriptionControllerUnsubscribe(skuId) : stockSubscriptionControllerSubscribe(skuId)),
    onSuccess: () => {
      toast.success(subscribed ? 'Đã hủy nhận thông báo' : 'Sẽ báo bạn ngay khi có hàng');
      queryClient.invalidateQueries({ queryKey: ['/stock-subscriptions', skuId] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <div className="mt-5 space-y-2">
      <p className="text-sm text-error">Phân loại này đã hết hàng</p>
      <Button
        variant={subscribed ? 'ghost' : 'soft'}
        wide
        loading={toggle.isPending}
        onClick={() => (authed ? toggle.mutate() : navigate('/login'))}
      >
        <BellRing size={16} aria-hidden />
        {subscribed ? 'Đã đăng ký — bấm để hủy' : 'Báo khi có hàng'}
      </Button>
    </div>
  );
}
