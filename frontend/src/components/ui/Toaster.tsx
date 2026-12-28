'use client';
// @path frontend/src/components/ui/Toaster.tsx
// @owner frontend
// @responsibility Mostra os avisos rápidos
import Link from 'next/link';
import { AlertTriangle, Check, X } from 'lucide-react';
import { useToasts } from '@/stores/toast.store';

export function Toaster() {
  const { toasts, dismiss } = useToasts();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-20 z-[60] flex flex-col items-end gap-2 lg:bottom-6 lg:left-auto lg:right-6">
      {toasts.map(({ id, tone, message, href }) => (
        <div key={id} className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border bg-card p-3 text-sm shadow-lg shadow-black/15 dark:shadow-black/40">
          {tone === 'success'
            ? <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            : <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-danger" />}
          <p className="min-w-0 flex-1 break-words">
            {message}
            {href && <Link href={href} onClick={() => dismiss(id)} className="ml-2 font-medium text-primary-text underline-offset-4 hover:underline">Ver</Link>}
          </p>
          <button type="button" onClick={() => dismiss(id)} aria-label="Dispensar aviso" className="rounded text-muted-foreground hover:text-foreground">
            <X aria-hidden className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
