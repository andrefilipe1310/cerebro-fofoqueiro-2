'use client';
// @path frontend/src/components/features/settings/ThemeSettings.tsx
// @owner frontend
// @responsibility Escolher o modo claro, o noturno ou seguir o aparelho
import { Segmented } from '@/components/ui/Page';
import { Section } from '@/components/ui/Section';
import { setTheme, useTheme, type Theme } from '@/lib/hooks/useTheme';

const OPTIONS: { value: Theme; label: string }[] = [
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Noturno' },
  { value: 'auto', label: 'Igual ao aparelho' },
];

export function ThemeSettings() {
  const { theme } = useTheme();
  return (
    <Section title="Aparência" description="Vale só neste navegador. A área do vídeo fica escura nos dois modos, para não atrapalhar a visão de cenas noturnas.">
      <Segmented label="Modo" options={OPTIONS} value={theme} onChange={setTheme} />
    </Section>
  );
}
