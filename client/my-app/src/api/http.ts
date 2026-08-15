import axios, { type InternalAxiosRequestConfig } from 'axios';
import { authControllerRefreshToken } from './auth/auth';
import { tokenStore } from './token';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

axios.defaults.baseURL = API_URL;

type RefreshWaiter = (ok: boolean) => void;

let isRefreshing = false;
let waiters: RefreshWaiter[] = [];

function notifyWaiters(ok: boolean) {
  waiters.forEach((w) => w(ok));
  waiters = [];
}

axios.interceptors.request.use((config) => {
  const token = tokenStore.getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

axios.interceptors.response.use(
  (res) => res,
  async (error) => {
    const config = error.config as RetryableConfig | undefined;
    const status = error.response?.status;
    const url = String(config?.url ?? '');

    const isAuthEndpoint = url.startsWith('/auth/');
    if (!config || status !== 401 || config._retry || isAuthEndpoint) {
      throw error;
    }
    if (!tokenStore.getRefreshToken()) {
      redirectToLogin();
      throw error;
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        waiters.push((ok) => (ok ? resolve(axios(config)) : reject(error)));
      });
    }

    isRefreshing = true;
    config._retry = true;
    try {
      const { data } = await authControllerRefreshToken({
        refreshToken: tokenStore.getRefreshToken()!,
      });
      tokenStore.setTokens(data.accessToken, data.refreshToken);
      notifyWaiters(true);
      return axios(config);
    } catch (refreshError) {
      tokenStore.clear();
      notifyWaiters(false);
      redirectToLogin();
      throw refreshError;
    } finally {
      isRefreshing = false;
    }
  },
);

function redirectToLogin() {
  if (window.location.pathname !== '/login') {
    window.location.assign('/login');
  }
}
