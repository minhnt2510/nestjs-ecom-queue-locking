import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * VNPAY redirects the browser here after checkout. The query is deliberately
 * not treated as proof of payment: the payment page polls our authenticated
 * backend, which is updated only by VNPAY IPN.
 */
export function VnpayReturnPage() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const reference = new URLSearchParams(location.search).get('vnp_TxnRef');
    const paymentId = Number(reference);
    navigate(Number.isInteger(paymentId) && paymentId > 0 ? `/payments/${paymentId}?returned=1` : '/cart', { replace: true });
  }, [location.search, navigate]);

  return <p className="mx-auto max-w-xl px-4 py-12 text-sm text-ink-soft">Đang kiểm tra trạng thái thanh toán…</p>;
}
