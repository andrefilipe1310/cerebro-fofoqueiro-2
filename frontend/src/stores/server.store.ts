// @path frontend/src/stores/server.store.ts
// @owner frontend
// @responsibility Se o backend respondeu na última vez que as câmeras ou a sessão foram pedidas
import { create } from 'zustand';

export const useServerStore = create<{ apiOnline: boolean }>(() => ({ apiOnline: true }));
