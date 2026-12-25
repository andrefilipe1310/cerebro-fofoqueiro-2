// @path frontend/src/lib/api/alerts.ts
// @owner frontend
// @responsibility Alertas: lista e reconhecimento
import { apiClient } from './client';
import type { Alert, AlertStatus, Page } from '@/types';

export const alertsApi = {
  list: (params: { status?: AlertStatus; page?: number; size?: number }) =>
    apiClient.get<Page<Alert>>('/alerts', { params }).then((r) => r.data),
  acknowledge: (id: string) => apiClient.patch<Alert>(`/alerts/${id}/acknowledge`),
  acknowledgeAll: () => apiClient.patch<{ acknowledged: number }>('/alerts/acknowledge-all').then((r) => r.data.acknowledged),
};
