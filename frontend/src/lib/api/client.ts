// @path frontend/src/lib/api/client.ts
// @owner frontend
// @responsibility Axios client configurado — interceptors para JWT + refresh automático
// @see docs/SECURITY_LGPD.md#autenticacao | docs/API_CONTRACTS.md#convencoes
import axios, { AxiosError, AxiosInstance } from 'axios';
import { isOutage } from './lastKnown';
import { clearSession, storeTokens } from './session';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000';

export const apiClient: AxiosInstance = axios.create({
  baseURL: `${BASE_URL}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15_000,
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

  const { data } = await axios.post(`${BASE_URL}/api/v1/auth/refresh`, { refresh_token: refreshToken }, { timeout: 15_000 });
  storeTokens(data);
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
      } catch (refreshError) {
        // Servidor parado não é sessão vencida: tirar a pessoa daqui apagaria as câmeras da tela
        if (isOutage(refreshError)) return Promise.reject(refreshError);
        clearSession();
        window.location.href = '/login?motivo=expirou';
      }
    }

    return Promise.reject(error);
  }
);
