'use client';
// @path frontend/src/components/ui/ThemeToggle.tsx
// @owner frontend
// @responsibility Trocar entre modo claro e noturno
import { Moon, Sun } from 'lucide-react';
import { setTheme, useTheme } from '@/lib/hooks/useTheme';
import { Button } from './Button';

export function ThemeToggle() {
  const { dark } = useTheme();
  const label = dark ? 'Usar modo claro' : 'Usar modo noturno';
  const Icon = dark ? Sun : Moon;
  return (
    <Button variant="ghost" icon aria-label={label} title={label} onClick={() => setTheme(dark ? 'light' : 'dark')}>
      <Icon aria-hidden className="h-4 w-4" />
    </Button>
  );
}
