// @path frontend/src/components/features/cameras/StatusBadge.tsx
// @owner frontend
// @responsibility Estado da câmera em palavras e cor
import { cn } from '@/lib/utils/cn';
import type { CameraStatus } from '@/types';

export const STATUS: Record<CameraStatus, { label: string; dot: string; text: string }> = {
  ONLINE: { label: 'No ar', dot: 'bg-success', text: 'text-success' },
  OFFLINE: { label: 'Fora do ar', dot: 'bg-danger', text: 'text-danger' },
  UNKNOWN: { label: 'Conectando', dot: 'bg-warning', text: 'text-warning' },
};

export function StatusDot({ status, className }: { status: CameraStatus; className?: string }) {
  return <span role="img" aria-label={STATUS[status].label} className={cn('h-2 w-2 shrink-0 rounded-[1px]', STATUS[status].dot, className)} />;
}

export function StatusBadge({ status }: { status: CameraStatus }) {
  const { label, dot, text } = STATUS[status];
  return (
    <span className={cn('inline-flex items-center gap-2 whitespace-nowrap text-sm font-medium', text)}>
      <span aria-hidden className={cn('h-2 w-2 rounded-[1px]', dot)} /> {label}
    </span>
  );
}
