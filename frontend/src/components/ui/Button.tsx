// @path frontend/src/components/ui/Button.tsx
// @owner frontend
// @responsibility Botões e links com aparência de botão
import Link from 'next/link';
import { forwardRef } from 'react';
import { cn } from '@/lib/utils/cn';

const VARIANTS = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary/85',
  secondary: 'bg-raised text-foreground hover:bg-border',
  ghost: 'text-muted-foreground hover:bg-raised hover:text-foreground',
  danger: 'bg-danger-solid text-white hover:bg-danger-solid/85',
};

interface Look {
  variant?: keyof typeof VARIANTS;
  /** Só ícone: quadrado e com aria-label obrigatório em quem usa. */
  icon?: boolean;
  small?: boolean;
}

function look({ variant = 'primary', icon, small }: Look, className?: string) {
  return cn(
    'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors',
    'disabled:pointer-events-none disabled:opacity-50',
    small ? 'h-8 px-3' : 'h-10 px-4 lg:h-9',
    icon && (small ? 'w-8 px-0' : 'w-10 px-0 lg:w-9 lg:px-0'),
    VARIANTS[variant],
    className
  );
}

type ButtonProps = Look & React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean };

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, icon, small, loading, className, children, disabled, type = 'button', ...props },
  ref
) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} aria-busy={loading} className={look({ variant, icon, small }, className)} {...props}>
      {loading && <Spinner />}
      {!(loading && icon) && children}
    </button>
  );
});

export function ButtonLink({ variant, icon, small, className, ...props }: Look & React.ComponentProps<typeof Link>) {
  return <Link className={look({ variant, icon, small }, className as string)} {...props} />;
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn('h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent', className)} />
  );
}
