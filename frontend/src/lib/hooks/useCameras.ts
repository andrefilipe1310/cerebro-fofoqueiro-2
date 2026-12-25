// @path frontend/src/lib/hooks/useCameras.ts
// @owner frontend
// @responsibility Consultas compartilhadas de câmeras, locais, saúde e gravação das últimas 24 horas
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { camerasApi, locationsApi } from '@/lib/api/cameras';
import { recordingsApi } from '@/lib/api/recordings';

export function useCameras() {
  return useQuery({
    queryKey: ['cameras'],
    queryFn: camerasApi.list,
    refetchInterval: 15_000, // o estado é medido a cada 30 s
  });
}

export function useHealth() {
  const query = useQuery({ queryKey: ['health'], queryFn: camerasApi.health, refetchInterval: 30_000 });
  return useMemo(() => new Map(query.data?.map((h) => [h.camera_id, h])), [query.data]);
}

export function useLocations() {
  return useQuery({ queryKey: ['locations'], queryFn: locationsApi.list });
}

export function useLocationNames() {
  const { data } = useLocations();
  return useMemo(() => new Map(data?.map((l) => [l.id, l.name])), [data]);
}

const DAY = 24 * 60 * 60 * 1000;

/** O que cada câmera gravou nas últimas 24 horas, com o período exato consultado. */
export function useCoverage() {
  return useQuery({
    queryKey: ['coverage'],
    queryFn: async () => {
      const to = new Date();
      const from = new Date(to.getTime() - DAY);
      const timelines = await recordingsApi.coverage(from, to);
      return { from, to, byCamera: new Map(timelines.map((t) => [t.camera_id, t])) };
    },
    refetchInterval: 60_000,
  });
}
