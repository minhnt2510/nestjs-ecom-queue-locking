import {
  createContext,
  useContext,
  useEffect,
  useRef,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  authControllerLogin,
  authControllerLoginWithOtp,
  authControllerRegister,
  authControllerLogout,
  cartControllerAddItem,
} from '../../../api/hooks';
import { profileControllerGetProfile } from '../../../api/hooks';
import { tokenStore } from '../../../api/token';
import { clearGuestCart, loadGuestCart } from '../../checkout/lib/guestCart';
import type {
  AuthControllerLoginBody,
  AuthControllerLoginWithOtpBody,
  AuthControllerRegisterBody,
  ProfileControllerGetProfile200,
} from '../../../api/hooks';
import { Outlet } from 'react-router-dom';
import { getRoleHome, getRoleName } from './roles';

type AuthStatus = 'loading' | 'authenticated' | 'guest';

type ViewMode = 'BUYER' | 'SELLER' | 'ADMIN';

interface AuthContextValue {
  user: ProfileControllerGetProfile200 | null;
  status: AuthStatus;
  viewMode: ViewMode;
  login: (body: AuthControllerLoginBody) => Promise<void>;
  loginWithOtp: (body: AuthControllerLoginWithOtpBody) => Promise<void>;
  register: (body: AuthControllerRegisterBody) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function errorMessage(err: unknown): string {
  const data = (err as { response?: { data?: unknown } }).response?.data as
    | { message?: string | string[]; errors?: Array<{ message: string }> }
    | undefined;
  if (Array.isArray(data?.errors)) {
    return data.errors.map((e) => e.message).join(', ');
  }
  const message = data?.message;
  if (Array.isArray(message)) return message.join(', ');
  if (typeof message === 'string') return message;
  return 'Đã xảy ra lỗi, vui lòng thử lại';
}

export function AuthProvider() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const hasToken = Boolean(
    tokenStore.getAccessToken() || tokenStore.getRefreshToken(),
  );

  const profileQuery = useQuery({
    queryKey: ['profile'],
    queryFn: ({ signal }) => profileControllerGetProfile({ signal }),
    enabled: hasToken,
    select: (res) => res.data,
    retry: false,
    // Refresh role/navigation for sessions already open when Admin changes access.
    refetchInterval: 30_000,
    refetchOnWindowFocus: 'always',
  });

  const status: AuthStatus = !hasToken
    ? 'guest'
    : profileQuery.isPending
      ? 'loading'
      : profileQuery.isError && !profileQuery.data
        ? 'guest'
        : 'authenticated';

  const viewMode: ViewMode = location.pathname.startsWith('/admin')
    ? 'ADMIN'
    : location.pathname.startsWith('/seller')
      ? 'SELLER'
      : 'BUYER';

  // Gộp giỏ hàng khách vào tài khoản ngay sau khi đăng nhập (mọi đường: form, Google)
  const mergedRef = useRef(false);
  useEffect(() => {
    if (status !== 'authenticated' || mergedRef.current) return;
    mergedRef.current = true;
    const guest = loadGuestCart();
    if (guest.length === 0) return;
    Promise.allSettled(
      guest.map((item) =>
        cartControllerAddItem({ skuId: item.skuId, quantity: item.quantity }),
      ),
    ).finally(() => {
      clearGuestCart();
      queryClient.invalidateQueries({ queryKey: ['/cart'] });
      toast.success(
        `Đã gộp ${guest.length} sản phẩm từ giỏ hàng tạm vào tài khoản`,
      );
    });
  }, [status, queryClient]);

  const loginMutation = useMutation({
    mutationFn: async (body: AuthControllerLoginBody) => {
      const { data } = await authControllerLogin(body);
      // Login returns only roleId. Load the authoritative profile before granting navigation.
      await queryClient.cancelQueries({ queryKey: ['profile'], exact: true });
      queryClient.removeQueries({ queryKey: ['profile'], exact: true });
      tokenStore.setTokens(data.accessToken, data.refreshToken);
      try {
        const profile = await queryClient.fetchQuery({
          queryKey: ['profile'],
          queryFn: ({ signal }) => profileControllerGetProfile({ signal }),
          staleTime: 0,
          retry: false,
        });
        return profile.data;
      } catch (error) {
        // Do not fall back to a guessed role or leave a partially loaded session.
        tokenStore.clear();
        queryClient.removeQueries({ queryKey: ['profile'], exact: true });
        throw error;
      }
    },
    onSuccess: (profile) => {
      // Quay lại trang trước khi đăng nhập (vd: giỏ hàng) nếu có
      const from = (location.state as { from?: string } | null)?.from;
      if (from && from !== '/login') {
        navigate(from, { replace: true });
        return;
      }
      // Không có đích đến cụ thể → về trang chính của vai
      navigate(getRoleHome(getRoleName(profile.role?.name)), { replace: true });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const loginWithOtpMutation = useMutation({
    mutationFn: async (body: AuthControllerLoginWithOtpBody) => {
      const { data } = await authControllerLoginWithOtp(body);
      await queryClient.cancelQueries({ queryKey: ['profile'], exact: true });
      queryClient.removeQueries({ queryKey: ['profile'], exact: true });
      tokenStore.setTokens(data.accessToken, data.refreshToken);
      try {
        const profile = await queryClient.fetchQuery({
          queryKey: ['profile'],
          queryFn: ({ signal }) => profileControllerGetProfile({ signal }),
          staleTime: 0,
          retry: false,
        });
        return profile.data;
      } catch (error) {
        tokenStore.clear();
        queryClient.removeQueries({ queryKey: ['profile'], exact: true });
        throw error;
      }
    },
    onSuccess: (profile) => {
      const from = (location.state as { from?: string } | null)?.from;
      if (from && from !== '/login') {
        navigate(from, { replace: true });
        return;
      }
      navigate(getRoleHome(getRoleName(profile.role?.name)), { replace: true });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const registerMutation = useMutation({
    mutationFn: (body: AuthControllerRegisterBody) =>
      authControllerRegister(body),
    onSuccess: () => {
      toast.success('Đăng ký thành công, vui lòng đăng nhập');
      navigate('/login', { replace: true });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const logoutMutation = useMutation({
    mutationFn: () =>
      authControllerLogout({
        refreshToken: tokenStore.getRefreshToken() ?? '',
      }),
    onSettled: () => {
      tokenStore.clear();
      queryClient.clear();
      mergedRef.current = false;
      navigate('/login', { replace: true });
    },
  });

  const value: AuthContextValue = {
    user: status === 'authenticated' ? profileQuery.data ?? null : null,
    status,
    viewMode,
    login: async (body) => {
      await loginMutation.mutateAsync(body);
    },
    loginWithOtp: async (body) => {
      await loginWithOtpMutation.mutateAsync(body);
    },
    register: async (body) => {
      await registerMutation.mutateAsync(body);
    },
    logout: async () => {
      await logoutMutation.mutateAsync();
    },
  };

  return (
    <AuthContext.Provider value={value}>
      <Outlet />
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth phải dùng bên trong AuthProvider');
  }
  return ctx;
}
