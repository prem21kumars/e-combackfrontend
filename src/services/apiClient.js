import axios from 'axios';

/**
 * OO Toys Enterprise API Client
 * Connected to Spring Boot REST API (/api/v1)
 */

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';
const AUTH_STORAGE_KEY = 'OO Toys_auth';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  withCredentials: true,
});

// Shared promise so concurrent 401 calls don't race rotated refresh tokens
let refreshPromise = null;

const refreshAccessToken = async () => {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) throw new Error('No auth session');
    const parsed = JSON.parse(raw);
    const refreshToken = parsed?.refreshToken || parsed?.user?.refreshToken;
    if (!refreshToken) throw new Error('No refresh token available');

    const res = await axios.post(
      `${API_BASE_URL}/auth/refresh-token`,
      { refreshToken },
      { headers: { 'Content-Type': 'application/json' }, withCredentials: true }
    );

    const authData = res.data?.data;
    if (!authData?.accessToken) throw new Error('Refresh response missing accessToken');

    const updatedPayload = {
      ...parsed,
      token: authData.accessToken,
      accessToken: authData.accessToken,
      refreshToken: authData.refreshToken || refreshToken,
      user: parsed.user
        ? {
            ...parsed.user,
            token: authData.accessToken,
            accessToken: authData.accessToken,
            refreshToken: authData.refreshToken || refreshToken,
          }
        : undefined,
    };

    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updatedPayload));
    return authData.accessToken;
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
};

// Request interceptor: attach JWT bearer token & clear JSON Content-Type for FormData
apiClient.interceptors.request.use(
  (config) => {
    if (config.data instanceof FormData && config.headers) {
      delete config.headers['Content-Type'];
    }
    try {
      const authData = localStorage.getItem(AUTH_STORAGE_KEY);
      if (authData) {
        const parsed = JSON.parse(authData);
        const token = parsed.accessToken || parsed.token;
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
      }
    } catch (e) {
      console.warn('Could not parse auth data from localStorage', e);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: automatically rotate refresh token on 401, or notify AuthContext on expiration
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const originalRequest = error.config || {};
    const url = originalRequest.url || '';

    const isAuthPublicCall =
      url.includes('/auth/login') ||
      url.includes('/auth/google') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh-token');

    if (status === 401 && !isAuthPublicCall && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const newToken = await refreshAccessToken();
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest);
      } catch (refreshErr) {
        console.warn('Session refresh failed, signing out:', refreshErr.message);
        try {
          localStorage.removeItem(AUTH_STORAGE_KEY);
        } catch {
          // ignore
        }
        window.dispatchEvent(new CustomEvent('auth:session-expired'));
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
