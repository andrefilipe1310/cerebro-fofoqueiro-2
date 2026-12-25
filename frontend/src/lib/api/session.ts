// @path frontend/src/lib/api/session.ts
// @owner frontend
// @responsibility Guarda e apaga os tokens da sessão no navegador
import type { LoginResponse } from '@/types';

export function storeTokens({ access_token, refresh_token }: Pick<LoginResponse, 'access_token' | 'refresh_token'>) {
  sessionStorage.setItem('access_token', access_token);
  if (refresh_token) sessionStorage.setItem('refresh_token', refresh_token);
  // O middleware só enxerga cookies; a API continua usando o cabeçalho Authorization
  document.cookie = `access_token=${access_token}; path=/; SameSite=Lax`;
}

export function clearSession() {
  sessionStorage.clear();
  document.cookie = 'access_token=; path=/; max-age=0';
}
