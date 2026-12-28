// @path frontend/src/lib/hooks/useTheme.ts
// @owner frontend
// @responsibility Modo claro, noturno ou o do aparelho, guardado neste navegador
import { useSyncExternalStore } from 'react';
import { DARK, KEY } from '@/lib/utils/themeScript';

export type Theme = 'auto' | 'light' | 'dark';

const listeners = new Set<() => void>();

function readTheme(): Theme {
  const saved = localStorage.getItem(KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'auto';
}

function apply() {
  const theme = readTheme();
  document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'auto' && matchMedia(DARK).matches));
  listeners.forEach((listener) => listener());
}

export function setTheme(theme: Theme) {
  localStorage.setItem(KEY, theme);
  apply();
}

function subscribe(listener: () => void) {
  if (!listeners.size) {
    matchMedia(DARK).addEventListener('change', apply);
    // Outra aba trocou o modo
    window.addEventListener('storage', apply);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    matchMedia(DARK).removeEventListener('change', apply);
    window.removeEventListener('storage', apply);
  };
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, readTheme, (): Theme => 'auto');
  const dark = useSyncExternalStore(subscribe, () => document.documentElement.classList.contains('dark'), () => true);
  return { theme, dark };
}
