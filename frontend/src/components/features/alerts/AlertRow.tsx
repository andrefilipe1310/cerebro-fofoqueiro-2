'use client';
// @path frontend/src/components/features/alerts/AlertRow.tsx
// @owner frontend
// @responsibility Uma linha de alerta, com atalho para a câmera e o botão de reconhecer
import Link from 'next/link';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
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
  const Icon = alert.severity === 'INFO' ? CheckCircle2 : AlertTriangle;
  const note = outcome(alert);

  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <Icon aria-hidden className={cn('mt-0.5 h-4 w-4 shrink-0', pending ? 'text-danger' : alert.severity === 'INFO' ? 'text-success' : 'text-muted-foreground')} />
      <div className="min-w-0 flex-1 text-sm">
        <p className="break-words font-medium">{alert.message}</p>
        <p className="mt-0.5 text-muted-foreground">
          <time dateTime={alert.triggered_at} title={formatDateTime(alert.triggered_at)}>
            {compact ? formatRelative(alert.triggered_at) : <span className="font-mono">{formatTime(new Date(alert.triggered_at))}</span>}
          </time>
          {note && <> · {note}</>}
          {alert.type === 'CAMERA_OFFLINE' && (
            <> · <Link href={`/recordings?camera=${alert.camera_id}&at=${Date.parse(alert.triggered_at) - 60_000}`} className="text-primary-text underline underline-offset-4">Ver gravação de antes</Link></>
          )}
        </p>
      </div>
      {pending && canOperate && (
        <Button variant="secondary" small loading={one.isPending} onClick={() => one.mutate(alert.id)}>Reconhecer</Button>
      )}
    </li>
  );
}
