'use client';
// @path frontend/src/components/ui/Field.tsx
// @owner frontend
// @responsibility Campos de formulário com rótulo, ajuda e erro ligados ao campo
import { Eye, EyeOff } from 'lucide-react';
import { forwardRef, useId, useState } from 'react';
import { cn } from '@/lib/utils/cn';

export const inputClass =
  'h-10 w-full rounded-md border border-input bg-card dark:bg-background px-3 text-base sm:text-sm placeholder:text-muted-foreground/60 aria-[invalid=true]:border-danger disabled:opacity-60';

interface FieldProps {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: string | null;
}

function Frame({ id, label, hint, error, children }: FieldProps & { id: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      {children}
      {(error || hint) && (
        <p id={`${id}-note`} role={error ? 'alert' : undefined} className={cn('mt-1.5 text-sm', error ? 'text-danger' : 'text-muted-foreground')}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

const describe = (id: string, { hint, error }: Pick<FieldProps, 'hint' | 'error'>) => ({
  id,
  'aria-invalid': !!error,
  'aria-describedby': error || hint ? `${id}-note` : undefined,
});

export const TextField = forwardRef<HTMLInputElement, FieldProps & React.InputHTMLAttributes<HTMLInputElement>>(
  function TextField({ label, hint, error, className, ...props }, ref) {
    const id = useId();
    return (
      <Frame id={id} label={label} hint={hint} error={error}>
        <input ref={ref} {...describe(id, { hint, error })} className={cn(inputClass, className)} {...props} />
      </Frame>
    );
  }
);

export function PasswordField({ label, hint, error, ...props }: FieldProps & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'className'>) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <Frame id={id} label={label} hint={hint} error={error}>
      <span className="relative block">
        <input type={visible ? 'text' : 'password'} spellCheck={false} {...describe(id, { hint, error })} className={cn(inputClass, 'pr-11')} {...props} />
        <button type="button" aria-label={visible ? 'Esconder senha' : 'Mostrar senha'} onClick={() => setVisible(!visible)}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground">
          <Icon aria-hidden className="h-4 w-4" />
        </button>
      </span>
    </Frame>
  );
}

/** Código de 6 números do aplicativo autenticador. */
export function CodeField({ value, onChange, ...props }: FieldProps & { value: string; onChange: (value: string) => void; autoFocus?: boolean }) {
  return (
    <TextField inputMode="numeric" autoComplete="one-time-code" className="font-mono text-lg tracking-[0.4em] sm:text-lg" {...props}
      value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))} />
  );
}

export function SelectField({ label, hint, error, className, ...props }: FieldProps & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Frame id={id} label={label} hint={hint} error={error}>
      <select {...describe(id, { hint, error })} className={cn(inputClass, className)} {...props} />
    </Frame>
  );
}

export function SwitchField({ label, hint, checked, onChange }: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="mt-0.5 block text-sm text-muted-foreground">{hint}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="relative mt-0.5 h-6 w-10 shrink-0 cursor-pointer appearance-none rounded-full bg-input transition-colors before:absolute before:left-0.5 before:top-0.5 before:h-5 before:w-5 before:rounded-full before:bg-foreground before:transition-transform checked:bg-primary checked:before:translate-x-4"
      />
    </label>
  );
}
