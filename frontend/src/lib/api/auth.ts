import { apiClient } from './client';
import type { LoginResponse } from '@/types';

export const authApi = {
  login: (email: string, password: string) =>
    apiClient.post<LoginResponse>('/auth/login', { email, password }),

  selectOrg: (tempToken: string, orgId: string) =>
    apiClient.post<LoginResponse>('/auth/select-org', { temp_token: tempToken, org_id: orgId }),

  verify2fa: (tempToken: string, totpCode: string) =>
    apiClient.post<LoginResponse>('/auth/2fa/verify', { temp_token: tempToken, totp_code: totpCode }),

  setup2fa: () =>
    apiClient.post<{ qr_code_url: string; secret: string }>('/auth/2fa/setup'),

  confirm2fa: (totpCode: string) =>
    apiClient.post('/auth/2fa/confirm', { totp_code: totpCode }),

  refresh: (refreshToken: string) =>
    apiClient.post<{ access_token: string; refresh_token: string; expires_in: number }>('/auth/refresh', {
      refresh_token: refreshToken,
    }),

  logout: () => apiClient.post('/auth/logout'),

  me: () => apiClient.get('/auth/me'),
};
