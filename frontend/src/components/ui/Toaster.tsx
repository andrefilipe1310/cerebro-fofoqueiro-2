'use client';
// @path frontend/src/components/ui/Toaster.tsx
// @owner frontend
// @responsibility Mostra os avisos rápidos
import Link from 'next/link';
import { AlertTriangle, Check, X } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { useToasts } from '@/stores/toast.store';

export function Toaster() {
  const { toasts, dismiss } = useToasts();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-20 z-[60] flex flex-col items-end gap-2 lg:bottom-6 lg:left-auto lg:right-6">
      {toasts.map(({ id, tone, message, href }) => (
        <div key={id} className={cn('pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-md p-3 text-sm font-medium shadow-lg shadow-black/25', tone === 'success' ? 'bg-foreground text-background' : 'bg-danger-solid text-white')}>
          {tone === 'success'
            ? <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
            : <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />}
          <p className="min-w-0 flex-1 break-words">
            {message}
            {href && <Link href={href} onClick={() => dismiss(id)} className="ml-2 underline underline-offset-4">Ver</Link>}
          </p>
          <button type="button" onClick={() => dismiss(id)} aria-label="Dispensar aviso" className="rounded opacity-75 hover:opacity-100">
            <X aria-hidden className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
