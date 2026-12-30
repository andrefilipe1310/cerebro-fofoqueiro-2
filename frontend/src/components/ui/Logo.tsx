// @path frontend/src/components/ui/Logo.tsx
// @owner frontend
// @responsibility Marca do Fofoqueiro ou da organização
import { cn } from '@/lib/utils/cn';

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('h-7 w-7 shrink-0', className)}>
      <path className="fill-primary" d="M8 3h16a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H14l-7 5v-5.1A6 6 0 0 1 2 19V9a6 6 0 0 1 6-6Z" />
      <circle cx="16" cy="14" r="6.5" className="fill-white dark:fill-bar" />
      <circle cx="16" cy="14" r="2.6" className="fill-primary" />
    </svg>
  );
}

/** Com logo próprio, a organização aparece no lugar do Fofoqueiro. */
export function Brand({ name, logoUrl, className }: { name?: string; logoUrl?: string | null; className?: string }) {
  if (logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- o endereço é livre, fora do que o next/image aceita
    return <img src={logoUrl} alt={name ?? ''} width={160} height={36} className={cn('h-9 w-auto max-w-[10rem] object-contain object-left', className)} />;
  }
  return (
    <span translate="no" className={cn('flex items-center gap-2.5 font-display text-lg font-bold', className)}>
      <Mark /> Fofoqueiro
    </span>
  );
}
