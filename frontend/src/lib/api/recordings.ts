// @path frontend/src/lib/api/recordings.ts
// @owner frontend
// @responsibility Gravações: o que existe em cada horário e o endereço do vídeo
import { apiClient } from './client';
import type { Timeline } from '@/types';

const urlFor = (kind: 'play-url' | 'clip-url') => (cameraId: string, start: Date, seconds: number) =>
  apiClient
    .get<{ url: string }>(`/recordings/${kind}`, { params: { cameraId, start: start.toISOString(), seconds } })
    .then((r) => r.data.url);

export const recordingsApi = {
  timeline: (cameraId: string, from: Date, to: Date) =>
    apiClient
      .get<Timeline>('/recordings/timeline', { params: { cameraId, from: from.toISOString(), to: to.toISOString() } })
      .then((r) => r.data),
  coverage: (from: Date, to: Date) =>
    apiClient
      .get<Timeline[]>('/recordings/coverage', { params: { from: from.toISOString(), to: to.toISOString() } })
      .then((r) => r.data),
  playUrl: urlFor('play-url'),
  clipUrl: urlFor('clip-url'),
};
