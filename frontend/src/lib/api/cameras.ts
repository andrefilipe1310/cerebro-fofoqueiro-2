// @path frontend/src/lib/api/cameras.ts
// @owner frontend
// @responsibility Câmeras, locais, saúde e endereço do vídeo ao vivo
import { apiClient } from './client';
import { lastKnown } from './lastKnown';
import type { Camera, CameraHealth, CameraInput, ConnectionTest, Location, Page, StreamUrls } from '@/types';

export const camerasApi = {
  // O maior plano tem 500 câmeras; as telas filtram e paginam em cima da lista completa
  list: () => lastKnown('cameras', () => apiClient.get<Page<Camera>>('/cameras', { params: { size: 500 } }).then((r) => r.data.content)),
  create: (input: CameraInput) => apiClient.post<Camera>('/cameras', input).then((r) => r.data),
  update: (id: string, input: CameraInput) => apiClient.put<Camera>(`/cameras/${id}`, input).then((r) => r.data),
  remove: (id: string) => apiClient.delete(`/cameras/${id}`),
  /** O endereço vale 12 horas: o último guardado ainda abre o vídeo com o servidor parado. */
  streamUrls: (id: string) =>
    lastKnown(`stream:${id}`, () => apiClient.get<StreamUrls>(`/cameras/${id}/stream-url`).then((r) => r.data)),
  testUrl: (rtspUrl: string) =>
    apiClient.post<ConnectionTest>('/cameras/test-connection', { rtsp_url: rtspUrl }).then((r) => r.data),
  test: (id: string) => apiClient.post<ConnectionTest>(`/cameras/${id}/test`).then((r) => r.data),
  health: () => apiClient.get<CameraHealth[]>('/health/cameras').then((r) => r.data),
};

export const locationsApi = {
  list: () => lastKnown('locations', () => apiClient.get<Location[]>('/locations').then((r) => r.data)),
  create: (name: string) => apiClient.post<Location>('/locations', { name }).then((r) => r.data),
};
