import axios, {
  type AxiosError,
  type InternalAxiosRequestConfig,
} from 'axios';
import { authControllerRefreshToken } from './hooks';
import { tokenStore } from './token';

axios.defaults.baseURL =
  import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

axios.defaults.headers.post['Content-Type'] = 'application/json';

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

/** Phiên thật sự hết hạn (refresh token bị từ chối): chỉ lúc này mới đăng xuất. */
class SessionExpiredError extends Error {}

const bearerOf = (config: InternalAxiosRequestConfig) => {
  const header = config.headers?.Authorization;
  return typeof header === 'string' ? header.replace(/^Bearer\s+/i, '') : null;
};

/** Gọi API làm mới token; tab khác vừa làm mới trước thì dùng luôn token mới, không đăng xuất. */
async function doRefresh(sentAccessToken: string | null): Promise<string> {
  // Request lỗi mang token cũ nhưng trong kho đã có token mới (tab khác / request khác vừa làm mới).
  const current = tokenStore.getAccessToken();
  if (current && sentAccessToken && current !== sentAccessToken) return current;

  const refreshToken = tokenStore.getRefreshToken();
  if (!refreshToken) throw new SessionExpiredError();
  try {
    const { data } = await authControllerRefreshToken({ refreshToken });
    tokenStore.setTokens(data.accessToken, data.refreshToken);
    return data.accessToken;
  } catch (err) {
    // Refresh token vừa được tab khác xoay vòng: kho đã có cặp token mới.
    const latest = tokenStore.getRefreshToken();
    if (latest && latest !== refreshToken) {
      const access = tokenStore.getAccessToken();
      if (access) return access;
    }
    const status = (err as AxiosError).response?.status;
    if (status === 401 || status === 403) throw new SessionExpiredError();
    // Lỗi mạng hoặc server đang khởi động lại: giữ phiên, chỉ báo lỗi cho request này.
    throw err;
  }
}

let refreshPromise: Promise<string> | null = null;

/** Một lần làm mới cho mọi request cùng lúc; khóa chung giữa các tab nếu trình duyệt hỗ trợ. */
function refreshAccessToken(sentAccessToken: string | null): Promise<string> {
  refreshPromise ??= (
    typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request('vendaria-token-refresh', () => doRefresh(sentAccessToken))
      : doRefresh(sentAccessToken)
  ).finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

/** Về đúng cổng đăng nhập của khu vực đang dùng (mua sắm, Kênh người bán, quản trị). */
function redirectToLogin() {
  tokenStore.clear();
  const path = window.location.pathname;
  const loginPath = path.startsWith('/admin')
    ? '/admin/login'
    : path.startsWith('/seller')
      ? '/seller/login'
      : '/login';
  if (path !== loginPath) window.location.assign(loginPath);
}

const requestId = axios.interceptors.request.use((config) => {
  const token = tokenStore.getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const responseId = axios.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetryableConfig | undefined;
    const isAuthUrl = config?.url?.startsWith('/auth/');
    if (error.response?.status !== 401 || !config || isAuthUrl || config._retry) {
      throw error;
    }
    if (!tokenStore.getRefreshToken()) {
      // Khách chưa đăng nhập gọi API cần quyền: không có phiên để làm mới.
      if (tokenStore.getAccessToken()) redirectToLogin();
      throw error;
    }
    config._retry = true;
    try {
      const token = await refreshAccessToken(bearerOf(config));
      config.headers.Authorization = `Bearer ${token}`;
      return axios(config);
    } catch (refreshError) {
      if (refreshError instanceof SessionExpiredError) redirectToLogin();
      throw error;
    }
  },
);

// Vite HMR nạp lại module này: gỡ interceptor cũ để không bị đăng ký hai lần
// (hai interceptor cùng làm mới một refresh token thì lần thứ hai bị từ chối và đăng xuất người dùng).
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    axios.interceptors.request.eject(requestId);
    axios.interceptors.response.eject(responseId);
  });
}

export const http = axios;
