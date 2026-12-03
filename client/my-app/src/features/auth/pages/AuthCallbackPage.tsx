import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { tokenStore } from '@/api/token';
import { tr } from '@/lib/i18n';

/**
 * Nhận tokens từ BE sau khi đăng nhập Google:
 * BE redirect về `${FRONTEND_URL}/auth/callback?accessToken=...&refreshToken=...&deviceToken=...`
 */
export function AuthCallbackPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    const accessToken = params.get('accessToken');
    const refreshToken = params.get('refreshToken');

    if (accessToken && refreshToken) {
      tokenStore.setTokens(accessToken, refreshToken);
      queryClient.clear();
      navigate('/', { replace: true });
    } else {
      navigate('/login', { replace: true });
    }
  }, [params, navigate, queryClient]);

  return (
    <div className="grid min-h-svh place-items-center bg-body-bg">
      <span
        className="h-8 w-8 animate-spin rounded-full border-2 border-line-strong border-t-accent"
        aria-label={tr('auth.dang_dang_nhap')}
      />
    </div>
  );
}
