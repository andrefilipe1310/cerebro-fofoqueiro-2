// @path frontend/src/lib/hooks/useSession.ts
// @owner frontend
// @responsibility Recupera usuário e organização a partir do token, inclusive depois de recarregar a página
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/lib/api/auth';
import { orgsApi } from '@/lib/api/orgs';
import { clearSession } from '@/lib/api/session';
import { applyColor, colorFromCss } from '@/lib/utils/branding';
import { useAuthStore } from '@/stores/auth.store';

export function useSession() {
  const { user, org, setSession } = useAuthStore();
  const { data, isError, refetch } = useQuery({
    queryKey: ['session'],
    queryFn: async () => {
      const [me, current] = await Promise.all([authApi.me(), orgsApi.current()]);
      return { me, current };
    },
    enabled: !user,
  });

  useEffect(() => {
    if (data && !user) setSession(data.me, data.current);
  }, [data, user, setSession]);

  useEffect(() => {
    if (!org) return;
    applyColor(colorFromCss(org.css_override));
    return () => applyColor(null);
  }, [org]);

  return { user, org, isError, retry: refetch };
}

export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const clear = useAuthStore((s) => s.clear);
  return async () => {
    try {
      await authApi.logout();
    } catch {
      // Sem servidor, ainda dá para encerrar a sessão neste navegador
    }
    clearSession();
    clear();
    // Os dados em memória são da organização de quem saiu
    queryClient.clear();
    router.push('/login');
  };
}
