'use client';
// @path frontend/src/app/(dashboard)/overview/page.tsx
// @owner frontend
// @responsibility Primeira tela: o que está fora do ar agora e o que cada câmera gravou nas últimas 24 horas
import Link from 'next/link';
import { AlertRow } from '@/components/features/alerts/AlertRow';
import { StatusDot, STATUS } from '@/components/features/cameras/StatusBadge';
import { DayStrip } from '@/components/features/timeline/DayStrip';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState, LoadError, PageHeader, Skeleton } from '@/components/ui/Page';
import { usePendingAlerts } from '@/lib/hooks/useAlerts';
import { useCameras, useCoverage, useLocationNames } from '@/lib/hooks/useCameras';
import { formatDuration, formatHour } from '@/lib/utils/date';
import { PLANS } from '@/lib/utils/labels';
import { useAuthStore, usePermissions } from '@/stores/auth.store';
import type { Camera } from '@/types';

const WORST_FIRST = { OFFLINE: 0, UNKNOWN: 1, ONLINE: 2 };

function headline(cameras: Camera[]): string {
  const offline = cameras.filter((c) => c.status === 'OFFLINE').length;
  if (offline === cameras.length) return cameras.length === 1 ? 'A câmera está fora do ar' : 'Todas as câmeras estão fora do ar';
  if (offline) return `${offline} de ${cameras.length} câmeras fora do ar`;
  const connecting = cameras.filter((c) => c.status === 'UNKNOWN').length;
  if (connecting) return connecting === 1 ? '1 câmera ainda está conectando' : `${connecting} câmeras ainda estão conectando`;
  return cameras.length === 1 ? 'A câmera está no ar' : `As ${cameras.length} câmeras estão no ar`;
}

export default function OverviewPage() {
  const org = useAuthStore((s) => s.org);
  const { canOperate } = usePermissions();
  const { data: cameras, isError, refetch } = useCameras();
  const { data: coverage, isError: noCoverage } = useCoverage();
  const { data: alerts } = usePendingAlerts();
  const locations = useLocationNames();

  if (isError) return <LoadError what="as câmeras" onRetry={refetch} />;
  if (!cameras) return <Skeleton />;
  if (!cameras.length) {
    return (
      <EmptyState title="Cadastre a primeira câmera" action={canOperate && <ButtonLink href="/cameras?new=1">Adicionar câmera</ButtonLink>}>
        Você precisa do endereço RTSP dela, que fica no aplicativo ou no manual do fabricante. Dá para testar a conexão antes de salvar.
      </EmptyState>
    );
  }

  const sorted = [...cameras].sort((a, b) => WORST_FIRST[a.status] - WORST_FIRST[b.status] || a.name.localeCompare(b.name, 'pt-BR'));
  const hours = coverage ? [0, 6, 12, 18, 24].map((h) => new Date(coverage.from.getTime() + h * 3_600_000)) : [];

  return (
    <>
      <PageHeader title={headline(cameras)} description={org && `${cameras.length} de ${org.max_cameras} câmeras do plano ${PLANS[org.plan]} em uso`}>
        <ButtonLink href="/mosaic" variant="secondary">Abrir mosaico</ButtonLink>
      </PageHeader>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="gravacao">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="gravacao" className="font-medium">O que foi gravado nas últimas 24 horas</h2>
            <p className="flex items-center gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-2"><span aria-hidden className="h-3 w-3 rounded-sm bg-primary/80" />Gravado</span>
              <span className="flex items-center gap-2"><span aria-hidden className="bg-gap h-3 w-3 rounded-sm border" />Sem gravação</span>
            </p>
          </div>
          {noCoverage && <p role="alert" className="mb-3 text-sm text-danger">O servidor de gravações não respondeu. As faixas voltam sozinhas quando ele responder.</p>}
          <ul className="divide-y rounded-lg border bg-card">
            {sorted.map((camera) => {
              const timeline = coverage?.byCamera.get(camera.id);
              return (
                <li key={camera.id}>
                  <Link href={`/recordings?camera=${camera.id}`} className="grid gap-x-6 gap-y-2 px-4 py-3 hover:bg-raised/60 focus-visible:ring-inset focus-visible:ring-offset-0 md:grid-cols-[13rem_minmax(0,1fr)_7rem] md:items-center">
                    <span className="flex min-w-0 items-center gap-3">
                      <StatusDot status={camera.status} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{camera.name}</span>
                        <span className="block truncate text-sm text-muted-foreground">
                          {camera.status === 'ONLINE' ? locations.get(camera.location_id ?? '') ?? 'Sem local' : STATUS[camera.status].label}
                        </span>
                      </span>
                    </span>
                    {coverage && timeline ? <DayStrip from={coverage.from} to={coverage.to} segments={timeline.segments} /> : <span className="h-6 rounded-sm bg-raised" />}
                    <span className="text-sm tabular-nums text-muted-foreground md:text-right">
                      {!camera.recording_enabled ? 'Gravação desligada' : timeline && (timeline.recorded_seconds ? formatDuration(timeline.recorded_seconds) : 'Nada gravado')}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div aria-hidden className="mt-2 hidden gap-x-6 px-4 md:grid md:grid-cols-[13rem_minmax(0,1fr)_7rem]">
            <span className="col-start-2 flex justify-between font-mono text-xs text-muted-foreground">
              {hours.map((hour, i) => <span key={hour.getTime()}>{i === 4 ? 'agora' : formatHour(hour)}</span>)}
            </span>
          </div>
        </section>

        <section aria-labelledby="pendentes">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="pendentes" className="font-medium">Alertas pendentes</h2>
            {!!alerts?.totalElements && <Link href="/alerts" className="text-sm text-primary-text underline-offset-4 hover:underline">Ver {alerts.totalElements === 1 ? 'o alerta' : `os ${alerts.totalElements}`}</Link>}
          </div>
          {alerts?.content.length
            ? <ul className="divide-y rounded-lg border bg-card">{alerts.content.map((alert) => <AlertRow key={alert.id} alert={alert} compact />)}</ul>
            : <p className="rounded-lg border bg-card px-4 py-6 text-sm text-muted-foreground">Nenhum alerta pendente.</p>}
        </section>
      </div>
    </>
  );
}
