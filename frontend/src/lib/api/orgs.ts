// @path frontend/src/lib/api/orgs.ts
// @owner frontend
// @responsibility Organização, equipe e auditoria
import { apiClient } from './client';
import type { AuditEntry, Branding, Org, Page, User, UserRole } from '@/types';

export const orgsApi = {
  current: () => apiClient.get<Org>('/organizations/me').then((r) => r.data),
  update: (input: Partial<Pick<Org, 'name' | 'domain' | 'logo_url' | 'css_override'>>) =>
    apiClient.put<Org>('/organizations/me', input).then((r) => r.data),
  brandingOf: (domain: string) =>
    apiClient.get<Branding>('/organizations/config', { params: { domain } }).then((r) => r.data),
};

export const teamApi = {
  list: () => apiClient.get<User[]>('/users').then((r) => r.data),
  create: (input: { email: string; password: string; role: UserRole }) => apiClient.post<User>('/users', input),
  changeRole: (id: string, role: UserRole) => apiClient.put<User>(`/users/${id}/role`, { role }),
  remove: (id: string) => apiClient.delete(`/users/${id}`),
};

export interface AuditFilter {
  action?: string;
  userId?: string;
  from?: string;
  to?: string;
}

export const auditApi = {
  search: (filter: AuditFilter, page: number, size: number) =>
    apiClient.get<Page<AuditEntry>>('/audit-logs', { params: { ...filter, page, size } }).then((r) => r.data),
};
