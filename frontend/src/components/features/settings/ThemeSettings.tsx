'use client';
// @path frontend/src/components/features/settings/ThemeSettings.tsx
// @owner frontend
// @responsibility Escolher o modo claro, o noturno ou seguir o aparelho
import { Monitor, Moon, Sun } from 'lucide-react';
import { Section } from '@/components/ui/Section';
import { cn } from '@/lib/utils/cn';
import { setTheme, useTheme, type Theme } from '@/lib/hooks/useTheme';

const OPTIONS: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Noturno', icon: Moon },
  { value: 'auto', label: 'Igual ao aparelho', icon: Monitor },
];

export function ThemeSettings() {
  const { theme } = useTheme();
  return (
    <Section title="Aparência" description="Vale só neste navegador. A área do vídeo fica escura nos dois modos, para não atrapalhar a visão de cenas noturnas.">
      <div role="group" aria-label="Modo" className="grid grid-cols-3 gap-3">
        {OPTIONS.map(({ value, label, icon: Icon }) => (
          <button key={value} type="button" aria-pressed={theme === value} onClick={() => setTheme(value)}
            className={cn('flex flex-col items-center gap-2 rounded-md border px-2 py-4 text-sm transition-colors', theme === value ? 'border-primary bg-primary/10 font-medium text-primary-text' : 'border-input hover:bg-raised')}>
            <Icon aria-hidden className="h-5 w-5" /> {label}
          </button>
        ))}
      </div>
    </Section>
  );
}
