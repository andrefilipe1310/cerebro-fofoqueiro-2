import { apiClient } from './client';
import type { Org } from '@/types';

/** Marca exibida antes do login. */
export interface OrgConfig {
  slug: string;
  name: string;
  logo_url: string | null;
  css_override: string | null;
}

export const orgsApi = {
  getCurrent: () => apiClient.get<Org>('/organizations/me'),

  getConfigByDomain: (domain: string) =>
    apiClient.get<OrgConfig>(`/organizations/config?domain=${domain}`),

  getConfigBySlug: (slug: string) =>
    apiClient.get<OrgConfig>(`/organizations/config?slug=${slug}`),
};
