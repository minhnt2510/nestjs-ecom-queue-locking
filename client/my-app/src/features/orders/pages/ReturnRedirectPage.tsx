import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { buyerReturnsControllerMine } from '../../../api/hooks';
import { LoadingSpinner } from '../../../shared/ui/LoadingSpinner';

/**
 * Đích của thông báo trả hàng phía người mua (`/returns/:id`): thông báo chỉ mang mã yêu cầu,
 * nên tra ra đơn chứa yêu cầu rồi chuyển thẳng vào chi tiết đơn, cuộn tới đúng yêu cầu.
 */
export function ReturnRedirectPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const mine = useQuery({ queryKey: ['/returns'], queryFn: () => buyerReturnsControllerMine().then((r) => r.data) });

  useEffect(() => {
    if (mine.isPending) return;
    const found = (mine.data ?? []).find((r) => r.id === Number(id));
    navigate(found ? `/orders/${found.orderId}?return=${found.id}` : '/orders', { replace: true });
  }, [mine.isPending, mine.data, id, navigate]);

  return (
    <div className="flex justify-center py-20">
      <LoadingSpinner />
    </div>
  );
}
