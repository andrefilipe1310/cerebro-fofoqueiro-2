'use client';
// @path frontend/src/components/features/alerts/AlertRow.tsx
// @owner frontend
// @responsibility Uma linha de alerta, com atalho para a câmera e o botão de reconhecer
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { useAcknowledge } from '@/lib/hooks/useAlerts';
import { cn } from '@/lib/utils/cn';
import { formatDateTime, formatDuration, formatRelative, formatTime } from '@/lib/utils/date';
import { usePermissions } from '@/stores/auth.store';
import type { Alert } from '@/types';

function outcome(alert: Alert): string | null {
  if (alert.type === 'CAMERA_ONLINE') return null;
  if (alert.resolved_at) {
    const seconds = (Date.parse(alert.resolved_at) - Date.parse(alert.triggered_at)) / 1000;
    return `Voltou depois de ${formatDuration(seconds)}`;
  }
  return alert.acknowledged_at ? `Reconhecido ${formatRelative(alert.acknowledged_at)}` : null;
}

export function AlertRow({ alert, compact }: { alert: Alert; compact?: boolean }) {
  const { one } = useAcknowledge();
  const { canOperate } = usePermissions();
  const pending = alert.status === 'TRIGGERED';
  const note = outcome(alert);

  return (
    <li className="flex items-start gap-x-4 py-3 text-sm">
      {!compact && <time dateTime={alert.triggered_at} title={formatDateTime(alert.triggered_at)} className="w-16 shrink-0 font-semibold tabular-nums">{formatTime(new Date(alert.triggered_at))}</time>}
      <div className="min-w-0 flex-1">
        <p className={cn('break-words', pending && 'font-semibold')}>
          {pending && <span aria-hidden className="mr-2 inline-block h-2 w-2 rounded-[1px] bg-danger" />}{alert.message}
        </p>
        <p className="mt-0.5 text-muted-foreground">
          {compact && <time dateTime={alert.triggered_at} title={formatDateTime(alert.triggered_at)}>{formatRelative(alert.triggered_at)}</time>}
          {note && <span className="mr-3">{note}</span>}
          {alert.type === 'CAMERA_OFFLINE' && (
            <Link href={`/recordings?camera=${alert.camera_id}&at=${Date.parse(alert.triggered_at) - 60_000}`} className={cn('text-foreground underline decoration-input underline-offset-4 hover:decoration-foreground', compact && 'ml-3')}>Ver gravação</Link>
          )}
        </p>
      </div>
      {pending && canOperate && (
        <Button variant="secondary" small loading={one.isPending} onClick={() => one.mutate(alert.id)}>Reconhecer</Button>
      )}
    </li>
  );
}
