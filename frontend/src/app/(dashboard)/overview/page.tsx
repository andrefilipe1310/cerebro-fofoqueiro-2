'use client';
// @path frontend/src/app/(dashboard)/overview/page.tsx
// @owner frontend
// @responsibility Situação geral: o que está fora do ar e o que cada câmera gravou nas últimas 24 horas
import Link from 'next/link';
import { AlertRow } from '@/components/features/alerts/AlertRow';
import { STATUS } from '@/components/features/cameras/StatusBadge';
import { Thumb } from '@/components/features/cameras/Thumb';
import { DayStrip } from '@/components/features/timeline/DayStrip';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState, LoadError, PageHeader, Skeleton } from '@/components/ui/Page';
import { usePendingAlerts } from '@/lib/hooks/useAlerts';
import { useCameras, useCoverage, useLocationNames } from '@/lib/hooks/useCameras';
import { byName } from '@/lib/utils/cameras';
import { cn } from '@/lib/utils/cn';
import { formatDuration, formatHour } from '@/lib/utils/date';
import { useAuthStore } from '@/stores/auth.store';
import type { Camera } from '@/types';

const WORST_FIRST = { OFFLINE: 0, UNKNOWN: 1, ONLINE: 2 };
const DAY_SECONDS = 24 * 60 * 60;
const COLUMNS = 'md:grid-cols-[17rem_minmax(0,1fr)_6rem]';

function headline(cameras: Camera[]): string {
  const offline = cameras.filter((c) => c.status === 'OFFLINE').length;
  if (offline === cameras.length) return cameras.length === 1 ? 'A câmera está fora do ar' : 'Todas as câmeras estão fora do ar';
  if (offline) return offline === 1 ? '1 câmera fora do ar' : `${offline} câmeras fora do ar`;
  const connecting = cameras.filter((c) => c.status === 'UNKNOWN').length;
  if (connecting) return connecting === 1 ? '1 câmera ainda está conectando' : `${connecting} câmeras ainda estão conectando`;
  return cameras.length === 1 ? 'A câmera está no ar' : `As ${cameras.length} câmeras estão no ar`;
}

export default function OverviewPage() {
  const org = useAuthStore((s) => s.org);
  const { data: cameras, isError, refetch } = useCameras();
  const { data: coverage, isError: noCoverage } = useCoverage();
  const { data: alerts, isError: noAlerts } = usePendingAlerts();
  const locations = useLocationNames();

  if (!cameras || !org) return isError ? <LoadError what="as câmeras" onRetry={refetch} /> : <Skeleton />;
  if (!cameras.length) {
    return <EmptyState title="Nenhuma câmera cadastrada" action={<ButtonLink href="/cameras">Ir para câmeras</ButtonLink>} />;
  }

  const sorted = [...cameras].sort((a, b) => WORST_FIRST[a.status] - WORST_FIRST[b.status] || byName(a, b));
  const hours = coverage ? [0, 6, 12, 18, 24].map((h) => new Date(coverage.from.getTime() + h * 3_600_000)) : [];
  const recorded = coverage && cameras.reduce((sum, c) => sum + (coverage.byCamera.get(c.id)?.recorded_seconds ?? 0), 0);
  const facts = [
    { label: 'No ar agora', value: `${cameras.filter((c) => c.status === 'ONLINE').length} de ${cameras.length}` },
    { label: 'Alertas pendentes', value: String(alerts?.totalElements ?? (noAlerts ? 'Sem resposta' : '…')) },
    { label: 'Gravado em 24 horas, somando todas', value: recorded === undefined ? (noCoverage ? 'Sem resposta' : '…') : formatDuration(recorded) },
    { label: 'Tempo de guarda', value: org.retention_days === 1 ? '1 dia' : `${org.retention_days} dias` },
  ];

  return (
    <>
      <PageHeader title={headline(cameras)} />

      <dl className="mb-8 grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border xl:grid-cols-4">
        {facts.map(({ label, value }) => (
          <div key={label} className="flex flex-col-reverse justify-end bg-card px-4 py-3">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="font-display text-2xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <section aria-labelledby="gravacao" className="min-w-0">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="gravacao" className="font-display text-lg font-semibold">Gravação nas últimas 24 horas</h2>
            <p className="flex items-center gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-2"><span aria-hidden className="h-3 w-3 rounded-sm bg-primary" />Gravado</span>
              <span className="flex items-center gap-2"><span aria-hidden className="bg-gap h-3 w-3 rounded-sm border" />Sem gravação</span>
            </p>
          </div>
          {noCoverage && <p role="alert" className="mb-3 text-sm text-danger">O servidor de gravações não respondeu. As faixas voltam sozinhas quando ele responder.</p>}
          <div className="rounded-lg border bg-card">
            <div aria-hidden className={cn('hidden gap-x-5 border-b px-4 py-2 font-mono text-xs text-muted-foreground md:grid', COLUMNS)}>
              <span className="col-start-2 flex justify-between">{hours.map((hour, i) => <span key={hour.getTime()}>{i === 4 ? 'agora' : formatHour(hour)}</span>)}</span>
            </div>
            <ul className="divide-y">
              {sorted.map((camera) => {
                const timeline = coverage?.byCamera.get(camera.id);
                return (
                  <li key={camera.id}>
                    <Link href={`/recordings?camera=${camera.id}`} className={cn('grid gap-x-5 gap-y-2 px-4 py-2.5 hover:bg-raised/60 focus-visible:ring-inset focus-visible:ring-offset-0 md:items-center', COLUMNS)}>
                      <span className="flex min-w-0 items-center gap-3">
                        <Thumb camera={camera} className="w-[4.5rem]" />
                        <span className="min-w-0 text-sm">
                          <span className="block truncate font-medium">{camera.name}</span>
                          <span className={cn('block truncate', camera.status === 'ONLINE' ? 'text-muted-foreground' : STATUS[camera.status].text)}>
                            {camera.status === 'ONLINE' ? locations.get(camera.location_id ?? '') ?? 'Sem local' : STATUS[camera.status].label}
                          </span>
                        </span>
                      </span>
                      {coverage && timeline ? <DayStrip from={coverage.from} to={coverage.to} segments={timeline.segments} /> : <span className="h-6 rounded-sm bg-raised" />}
                      <span className="text-sm tabular-nums text-muted-foreground md:text-right">
                        {!camera.recording_enabled ? 'Desligada' : timeline && `${Math.round((timeline.recorded_seconds / DAY_SECONDS) * 100)}%`}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section aria-labelledby="pendentes">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="pendentes" className="font-display text-lg font-semibold">Alertas pendentes</h2>
            {!!alerts?.totalElements && <Link href="/alerts" className="rounded text-sm text-primary-text underline-offset-4 hover:underline">Ver todos</Link>}
          </div>
          {alerts?.content.length
            ? <ul className="divide-y rounded-lg border bg-card">{alerts.content.map((alert) => <AlertRow key={alert.id} alert={alert} compact />)}</ul>
            : <p className="rounded-lg border bg-card px-4 py-6 text-sm text-muted-foreground">{alerts ? 'Nenhum alerta pendente.' : noAlerts ? 'O servidor não respondeu. Os alertas voltam sozinhos quando ele responder.' : 'Carregando…'}</p>}
        </section>
      </div>
    </>
  );
}
