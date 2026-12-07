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
} from '@/api/hooks';
import { profileControllerGetProfile } from '@/api/hooks';
import { tokenStore } from '@/api/token';
import { clearGuestCart, loadGuestCart } from '@/features/checkout/utils/guestCart';
import type {
  AuthControllerLoginBody,
  AuthControllerLoginWithOtpBody,
  AuthControllerRegisterBody,
  ProfileControllerGetProfile200,
} from '@/api/hooks';
import { Outlet } from 'react-router-dom';
import { getRoleHome, getRoleName } from '@/features/auth/constants/roles';
import { PORTALS, portalOfPath, type Portal } from '@/features/auth/constants/portals';
import { tr } from '@/lib/i18n';

type AuthStatus = 'loading' | 'authenticated' | 'guest';

type ViewMode = 'BUYER' | 'SELLER' | 'ADMIN';

interface AuthContextValue {
  user: ProfileControllerGetProfile200 | null;
  status: AuthStatus;
  viewMode: ViewMode;
  login: (body: AuthControllerLoginBody, portal?: Portal) => Promise<void>;
  loginWithOtp: (body: AuthControllerLoginWithOtpBody, portal?: Portal) => Promise<void>;
  register: (body: AuthControllerRegisterBody) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Đăng nhập đúng mật khẩu nhưng vai không được vào cổng đã chọn. */
class PortalDeniedError extends Error {}

/** Server từ chối phiên đăng nhập (không phải lỗi mạng / lỗi tạm thời). */
function isAuthError(err: unknown): boolean {
  const status = (err as { response?: { status?: number } } | null)?.response?.status;
  return status === 401 || status === 403;
}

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
  if (err instanceof PortalDeniedError) return err.message;
  return tr('auth.da_xay_ra_loi_vui_long');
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
    // Lỗi mạng hoặc server đang khởi động lại: thử lại, không coi là đã đăng xuất.
    retry: (count, err) => count < 3 && !isAuthError(err),
    // Refresh role/navigation for sessions already open when Admin changes access.
    refetchInterval: 30_000,
    refetchOnWindowFocus: 'always',
  });

  // Chỉ là khách khi không có token hoặc server từ chối phiên (401/403).
  // Lỗi tạm thời (mất mạng, backend đang nạp lại) giữ trạng thái chờ để không đá người dùng ra trang đăng nhập.
  const status: AuthStatus = !hasToken
    ? 'guest'
    : profileQuery.data
      ? 'authenticated'
      : profileQuery.isError && isAuthError(profileQuery.error)
        ? 'guest'
        : 'loading';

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
        tr('auth.da_gop_san_pham_tu_gio', { length: guest.length }),
      );
    });
  }, [status, queryClient]);

  const loginMutation = useMutation({
    mutationFn: async ({ body, portal }: { body: AuthControllerLoginBody; portal?: Portal }) => {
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
        const role = getRoleName(profile.data.role);
        if (portal && (!role || !PORTALS[portal].roles.includes(role))) {
          throw new PortalDeniedError(PORTALS[portal].deniedMessage);
        }
        return profile.data;
      } catch (error) {
        // Sai cổng: thu hồi phiên vừa cấp trên server rồi mới xóa token
        if (error instanceof PortalDeniedError) {
          void authControllerLogout({ refreshToken: data.refreshToken }).catch(() => {});
        }
        // Do not fall back to a guessed role or leave a partially loaded session.
        tokenStore.clear();
        queryClient.removeQueries({ queryKey: ['profile'], exact: true });
        throw error;
      }
    },
    onSuccess: (profile, { portal }) => {
      // Quay lại trang trước khi đăng nhập (vd: giỏ hàng) nếu có
      const from = (location.state as { from?: string } | null)?.from;
      if (from && !from.endsWith('/login')) {
        navigate(from, { replace: true });
        return;
      }
      // Không có đích đến cụ thể → về trang chính của vai
      navigate(portal ? PORTALS[portal].home : getRoleHome(getRoleName(profile.role)), { replace: true });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const loginWithOtpMutation = useMutation({
    mutationFn: async ({ body, portal }: { body: AuthControllerLoginWithOtpBody; portal?: Portal }) => {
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
        const role = getRoleName(profile.data.role);
        if (portal && (!role || !PORTALS[portal].roles.includes(role))) {
          throw new PortalDeniedError(PORTALS[portal].deniedMessage);
        }
        return profile.data;
      } catch (error) {
        if (error instanceof PortalDeniedError) {
          void authControllerLogout({ refreshToken: data.refreshToken }).catch(() => {});
        }
        tokenStore.clear();
        queryClient.removeQueries({ queryKey: ['profile'], exact: true });
        throw error;
      }
    },
    onSuccess: (profile, { portal }) => {
      const from = (location.state as { from?: string } | null)?.from;
      if (from && !from.endsWith('/login')) {
        navigate(from, { replace: true });
        return;
      }
      navigate(portal ? PORTALS[portal].home : getRoleHome(getRoleName(profile.role)), { replace: true });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const registerMutation = useMutation({
    mutationFn: (body: AuthControllerRegisterBody) =>
      authControllerRegister(body),
    onSuccess: () => {
      toast.success(tr('auth.dang_ky_thanh_cong_vui_long'));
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
      navigate(PORTALS[portalOfPath(location.pathname)].loginPath, { replace: true });
    },
  });

  const value: AuthContextValue = {
    user: status === 'authenticated' ? profileQuery.data ?? null : null,
    status,
    viewMode,
    login: async (body, portal) => {
      await loginMutation.mutateAsync({ body, portal });
    },
    loginWithOtp: async (body, portal) => {
      await loginWithOtpMutation.mutateAsync({ body, portal });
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
