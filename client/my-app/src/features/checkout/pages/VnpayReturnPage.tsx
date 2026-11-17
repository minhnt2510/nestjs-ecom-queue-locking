import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

/**
 * VNPAY redirects the browser here after checkout. In local development the
 * browser forwards the complete signed response to the backend because VNPAY
 * cannot reach an IPN URL on localhost. Production still requires IPN.
 */
export function VnpayReturnPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [message] = useState('Đang kiểm tra và xác nhận trạng thái thanh toán…');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const reference = params.get('vnp_TxnRef');
    const paymentId = Number(reference);
    if (!Number.isInteger(paymentId) || paymentId <= 0) {
      navigate('/cart', { replace: true });
      return;
    }

    let active = true;
    const verifyReturn = async () => {
      let returnCheck = 'ok';
      try {
        await axios.post('/webhooks/vnpay/return', Object.fromEntries(params.entries()));
        client.invalidateQueries({ queryKey: ['/cart'] });
        client.invalidateQueries({ queryKey: ['/buyer/orders'] });
        client.invalidateQueries({ queryKey: ['/buyer/payments', paymentId] });
      } catch {
        returnCheck = 'failed';
      }
      if (active) {
        navigate(`/payments/${paymentId}?returned=1&returnCheck=${returnCheck}`, { replace: true });
      }
    };

    void verifyReturn();
    return () => {
      active = false;
    };
  }, [location.search, navigate, client]);

  return <p className="mx-auto max-w-xl px-4 py-12 text-sm text-ink-soft">{message}</p>;
}
