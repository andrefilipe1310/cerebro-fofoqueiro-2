// @path frontend/src/lib/hooks/useQueryParams.ts
// @owner frontend
// @responsibility Guarda filtros no endereço da página, para recarregar e compartilhar o link sem perdê-los
import { useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

export function useQueryParams() {
  const params = useSearchParams();

  const set = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(window.location.search);
      Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
      // O router pediria a página de novo ao servidor do site; com ele parado, o rodízio do mosaico cairia
      window.history.replaceState(null, '', next.size ? `?${next}` : window.location.pathname);
    },
    []
  );

  return [params, set] as const;
}
