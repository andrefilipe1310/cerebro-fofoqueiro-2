'use client';
// @path frontend/src/components/ui/Page.tsx
// @owner frontend
// @responsibility Peças comuns das telas: cabeçalho, vazio, erro, carregando e escolha entre opções
import { useEffect } from 'react';
import { cn } from '@/lib/utils/cn';
import { Button } from './Button';

interface PageHeaderProps {
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  /** Uma linha só, para as telas em que o vídeo ou o mapa precisa do espaço. */
  slim?: boolean;
  /** No computador, a aba do topo já diz o nome da tela. */
  titleInTab?: boolean;
}

export function PageHeader({ title, description, children, slim, titleInTab }: PageHeaderProps) {
  useEffect(() => {
    document.title = `${title} · Fofoqueiro`;
  }, [title]);
  return (
    <header className={cn('flex flex-wrap items-center justify-between gap-x-6 gap-y-3', slim ? 'mb-3 lg:mb-0 lg:px-4 lg:py-2.5' : 'mb-7')}>
      <div className={cn('min-w-0', titleInTab && 'lg:sr-only')}>
        <h1 className={cn('break-words font-display font-semibold', slim ? 'text-lg' : 'text-2xl')}>{title}</h1>
        {description && <p className={cn('text-sm text-muted-foreground', !slim && 'mt-0.5')}>{description}</p>}
      </div>
      {children && <div className={cn('flex max-w-full flex-wrap items-center gap-2', titleInTab && 'lg:flex-1')}>{children}</div>}
    </header>
  );
}

/** Ocupa a janela inteira no computador, sem rolar. No celular, a página rola normalmente. */
export function FullPage({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col lg:absolute lg:inset-0">{children}</div>;
}

export function EmptyState({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="border-t-2 border-t-foreground py-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <p className="mt-1.5 max-w-prose text-sm text-muted-foreground">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <EmptyState title={`Não foi possível carregar ${what}`} action={<Button variant="secondary" onClick={onRetry}>Tentar de novo</Button>}>
      O servidor não respondeu. Confira sua conexão.
    </EmptyState>
  );
}

export function Skeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Carregando" className="space-y-2">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="h-14 animate-pulse bg-raised/60" />)}
    </div>
  );
}

export function Segmented<T extends string>({ label, options, value, onChange }: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex w-fit max-w-full overflow-x-auto rounded-md bg-raised">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'h-10 whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors focus-visible:ring-inset focus-visible:ring-offset-0 lg:h-9',
            value === option.value ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
