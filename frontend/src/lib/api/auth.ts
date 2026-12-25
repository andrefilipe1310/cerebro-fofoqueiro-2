// @path frontend/src/lib/api/auth.ts
// @owner frontend
// @responsibility Login, 2FA e senha
import { apiClient } from './client';
import { clearSession, storeTokens } from './session';
import type { LoginResponse, User } from '@/types';

export const authApi = {
  login: (email: string, password: string) =>
    apiClient.post<LoginResponse>('/auth/login', { email, password }).then((r) => r.data),
  selectOrg: (tempToken: string, orgId: string) =>
    apiClient.post<LoginResponse>('/auth/select-org', { temp_token: tempToken, org_id: orgId }).then((r) => r.data),
  verify2fa: (tempToken: string, code: string) =>
    apiClient.post<LoginResponse>('/auth/2fa/verify', { temp_token: tempToken, totp_code: code }).then((r) => r.data),
  setup2fa: () => apiClient.post<{ qr_code_url: string; secret: string }>('/auth/2fa/setup').then((r) => r.data),
  confirm2fa: (code: string) => apiClient.post('/auth/2fa/confirm', { totp_code: code }),
  changePassword: (current: string, next: string) =>
    apiClient.post('/auth/change-password', { current_password: current, new_password: next }),
  logout: () => apiClient.post('/auth/logout'),
  me: () => apiClient.get<User>('/auth/me').then((r) => r.data),
};

/** Guarda o que o login devolveu e diz para onde ir em seguida. */
export function continueLogin(response: LoginResponse): '/2fa' | '/workspace' | '/overview' {
  if (response.requires_2fa) {
    sessionStorage.setItem('temp_token', response.temp_token ?? '');
    return '/2fa';
  }
  if (response.requires_org_selection) {
    sessionStorage.setItem('pending_orgs', JSON.stringify(response.orgs ?? []));
    sessionStorage.setItem('pending_temp_token', response.temp_token ?? '');
    return '/workspace';
  }
  clearSession();
  storeTokens(response);
  return '/overview';
}
