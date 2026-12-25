// @path frontend/src/stores/auth.store.ts
// @owner frontend
// @responsibility Quem está usando o sistema e em qual organização
import { create } from 'zustand';
import type { Org, User } from '@/types';

interface AuthStore {
  user: User | null;
  org: Org | null;
  setSession: (user: User, org: Org) => void;
  setOrg: (org: Org) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  org: null,
  setSession: (user, org) => set({ user, org }),
  setOrg: (org) => set({ org }),
  clear: () => set({ user: null, org: null }),
}));

/** O que o papel da pessoa permite. O backend aplica as mesmas regras; aqui só evita mostrar botão que falharia. */
export function usePermissions() {
  const role = useAuthStore((s) => s.user?.role);
  return { isAdmin: role === 'ADMIN', canOperate: role === 'ADMIN' || role === 'OPERATOR' };
}
