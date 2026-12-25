// @path frontend/src/lib/hooks/useQueryParams.ts
// @owner frontend
// @responsibility Guarda filtros no endereço da página, para recarregar e compartilhar o link sem perdê-los
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

export function useQueryParams() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const set = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(window.location.search);
      Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
      router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
    },
    [router, pathname]
  );

  return [params, set] as const;
}
