// @path frontend/src/lib/api/client.ts
// @owner frontend
// @responsibility Axios client configurado — interceptors para JWT + refresh automático
// @see docs/SECURITY_LGPD.md#autenticacao | docs/API_CONTRACTS.md#convencoes
import axios, { AxiosError, AxiosInstance } from 'axios';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000';

export const apiClient: AxiosInstance = axios.create({
  baseURL: `${BASE_URL}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,  // envia cookies HttpOnly automaticamente
});

// Injeta o access token do localStorage (fallback enquanto HttpOnly cookies não estão configurados no dev)
apiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = sessionStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Uma renovação por vez: o refresh token só vale uma vez, e duas renovações paralelas derrubariam a sessão
let refreshing: Promise<string> | null = null;

async function refreshSession(): Promise<string> {
  const refreshToken = sessionStorage.getItem('refresh_token');
  if (!refreshToken) throw new Error('No refresh token');

  const { data } = await axios.post(`${BASE_URL}/api/v1/auth/refresh`, { refresh_token: refreshToken });
  sessionStorage.setItem('access_token', data.access_token);
  sessionStorage.setItem('refresh_token', data.refresh_token);
  document.cookie = `access_token=${data.access_token}; path=/; SameSite=Lax`;
  return data.access_token;
}

/** Mensagem de erro que o backend enviou, se houver. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  return (axios.isAxiosError(error) && error.response?.data?.error?.message) || fallback;
}

// Interceptor de resposta — trata 401 e tenta refresh automático
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as typeof error.config & { _retry?: boolean };

    // No login, 401 é senha ou código errado: a tela precisa mostrar o erro, não renovar a sessão
    const isLoginStep = /^\/auth\/(login|select-org|2fa\/verify)/.test(originalRequest?.url ?? '');

    if (error.response?.status === 401 && !isLoginStep && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        refreshing ??= refreshSession().finally(() => { refreshing = null; });
        const accessToken = await refreshing;

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        }

        return apiClient(originalRequest);
      } catch {
        sessionStorage.clear();
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);
