// @path frontend/src/stores/toast.store.ts
// @owner frontend
// @responsibility Avisos rápidos no canto da tela
import { create } from 'zustand';

export interface Toast {
  id: number;
  tone: 'success' | 'error' | 'alert';
  message: string;
  href?: string;
}

interface ToastStore {
  toasts: Toast[];
  dismiss: (id: number) => void;
}

const useStore = create<ToastStore>((set) => ({
  toasts: [],
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

let nextId = 1;

export function toast(tone: Toast['tone'], message: string, href?: string) {
  const id = nextId++;
  // Várias câmeras caindo juntas não podem cobrir a tela
  useStore.setState((s) => ({ toasts: [...s.toasts, { id, tone, message, href }].slice(-3) }));
  setTimeout(() => useStore.getState().dismiss(id), tone === 'success' ? 4000 : 8000);
}

export const useToasts = useStore;
