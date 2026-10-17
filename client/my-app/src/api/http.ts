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

axios.interceptors.request.use((config) => {
  const token = tokenStore.getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  
  const lang = localStorage.getItem('language') || 'vi';
  config.headers['Accept-Language'] = lang;
  
  return config;
});

let refreshPromise: Promise<string> | null = null;

function refreshAccessToken(): Promise<string> {
  refreshPromise ??= authControllerRefreshToken({
    refreshToken: tokenStore.getRefreshToken() ?? '',
  })
    .then(({ data }) => {
      tokenStore.setTokens(data.accessToken, data.refreshToken);
      return data.accessToken;
    })
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
}

function redirectToLogin() {
  tokenStore.clear();
  window.location.assign('/login');
}

axios.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetryableConfig | undefined;
    const isAuthUrl = config?.url?.startsWith('/auth/');
    if (error.response?.status !== 401 || !config || isAuthUrl || config._retry) {
      throw error;
    }
    if (!tokenStore.getRefreshToken()) {
      redirectToLogin();
      throw error;
    }
    config._retry = true;
    try {
      const token = await refreshAccessToken();
      config.headers.Authorization = `Bearer ${token}`;
      return axios(config);
    } catch {
      redirectToLogin();
      throw error;
    }
  },
);

export const http = axios;
