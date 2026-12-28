// @path frontend/src/lib/hooks/useSystemStatus.ts
// @owner frontend
// @responsibility Diz se o backend está respondendo. O vídeo ao vivo não depende dele
import { useServerStore } from '@/stores/server.store';
import { useCameras } from './useCameras';

export function useSystemStatus(): { apiOnline: boolean } {
  useCameras(); // a lista de câmeras é pedida a cada 15 s em qualquer tela e serve de sinal de vida
  return { apiOnline: useServerStore((s) => s.apiOnline) };
}
