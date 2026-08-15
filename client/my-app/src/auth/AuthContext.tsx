import {
  createContext,
  useContext,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  authControllerLogin,
  authControllerRegister,
  authControllerLogout,
} from '../api/auth/auth';
import { profileControllerGetProfile } from '../api/profile/profile';
import { tokenStore } from '../api/token';
import type { AuthControllerLoginBody } from '../api/schemas';
import type { AuthControllerRegisterBody } from '../api/schemas';
import type { ProfileControllerGetProfile200 } from '../api/schemas';
import { Outlet } from 'react-router-dom';

type AuthStatus = 'loading' | 'authenticated' | 'guest';

interface AuthContextValue {
  user: ProfileControllerGetProfile200 | null;
  status: AuthStatus;
  login: (body: AuthControllerLoginBody) => Promise<void>;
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
  return 'đã xảy ra lỗi, vui lòng thử lại';
}

export function AuthProvider() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const hasToken = Boolean(
    tokenStore.getAccessToken() || tokenStore.getRefreshToken(),
  );

  const profileQuery = useQuery({
    queryKey: ['profile'],
    queryFn: () => profileControllerGetProfile(),
    enabled: hasToken,
    select: (res) => res.data,
  });

  const status: AuthStatus = !hasToken
    ? 'guest'
    : profileQuery.isPending
      ? 'loading'
      : profileQuery.isError
        ? 'guest'
        : 'authenticated';

  const loginMutation = useMutation({
    mutationFn: (body: AuthControllerLoginBody) => authControllerLogin(body),
    onSuccess: ({ data }) => {
      tokenStore.setTokens(data.accessToken, data.refreshToken);
      queryClient.setQueryData(['profile'], { data: data.user });
      navigate('/profile', { replace: true });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const registerMutation = useMutation({
    mutationFn: (body: AuthControllerRegisterBody) =>
      authControllerRegister(body),
    onSuccess: () => {
      toast.success('đăng ký thành công, vui lòng đăng nhập');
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
      navigate('/login', { replace: true });
    },
  });

  const value: AuthContextValue = {
    user: profileQuery.data ?? null,
    status,
    login: async (body) => {
      await loginMutation.mutateAsync(body);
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
