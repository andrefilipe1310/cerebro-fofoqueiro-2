'use client';
// @path frontend/src/app/(dashboard)/cameras/[id]/page.tsx
// @owner frontend
// @responsibility Uma câmera: ao vivo, estado e o que gravou nas últimas 24 horas
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, History } from 'lucide-react';
import { CameraActions } from '@/components/features/cameras/CameraActions';
import { LivePlayer } from '@/components/features/cameras/LivePlayer';
import { StatusBadge } from '@/components/features/cameras/StatusBadge';
import { DayStrip } from '@/components/features/timeline/DayStrip';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState, FullPage, LoadError, PageHeader, Skeleton } from '@/components/ui/Page';
import { useCameras, useCoverage, useHealth, useLocationNames } from '@/lib/hooks/useCameras';
import { formatDuration, formatHour, formatRelative } from '@/lib/utils/date';

export default function CameraPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: cameras, isError, refetch } = useCameras();
  const { data: coverage } = useCoverage();
  const health = useHealth().get(id);
  const places = useLocationNames();

  if (!cameras) return isError ? <LoadError what="a câmera" onRetry={refetch} /> : <Skeleton />;
  const camera = cameras.find((c) => c.id === id);
  if (!camera) {
    return <EmptyState title="Esta câmera não existe mais" action={<ButtonLink href="/cameras" variant="secondary">Ver todas as câmeras</ButtonLink>} />;
  }
  const timeline = coverage?.byCamera.get(id);
  const details = [
    { label: 'Situação', value: <StatusBadge status={camera.status} /> },
    { label: 'Local', value: places.get(camera.location_id ?? '') ?? 'Sem local' },
    { label: 'Gravação', value: camera.recording_enabled ? 'Ligada' : 'Desligada' },
    { label: 'Gravado em 24 horas', value: timeline ? formatDuration(timeline.recorded_seconds) : '…' },
    ...(camera.status === 'OFFLINE' ? [{ label: 'Vista pela última vez', value: health?.last_seen_at ? formatRelative(health.last_seen_at) : 'Nunca conectou' }] : []),
  ];

  return (
    <FullPage>
      <PageHeader title={camera.name} slim>
        <ButtonLink href="/cameras" variant="ghost"><ArrowLeft aria-hidden className="h-4 w-4" /> Câmeras</ButtonLink>
        <CameraActions camera={camera} onDeleted={() => router.replace('/cameras')} />
      </PageHeader>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="dark min-w-0 lg:flex lg:flex-1 lg:bg-stage lg:p-3">
          <LivePlayer camera={camera} lastSeenAt={health?.last_seen_at} className="aspect-video lg:aspect-auto lg:flex-1" />
        </div>
        <aside aria-label="Detalhes" className="shrink-0 pt-6 lg:w-80 lg:overflow-y-auto lg:border-l lg:bg-card lg:p-5">
          <dl className="space-y-4">
            {details.map(({ label, value }) => (
              <div key={label} className="flex items-baseline justify-between gap-4 text-sm">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          {coverage && timeline && (
            <Link href={`/recordings?camera=${id}`} aria-label="Ver gravações das últimas 24 horas" className="mt-6 block rounded">
              <DayStrip from={coverage.from} to={coverage.to} segments={timeline.segments} className="h-10" />
              <span aria-hidden className="mt-1.5 flex justify-between font-mono text-xs text-muted-foreground"><span>{formatHour(coverage.from)}</span><span>agora</span></span>
            </Link>
          )}
          <ButtonLink href={`/recordings?camera=${id}`} variant="secondary" className="mt-5 w-full"><History aria-hidden className="h-4 w-4" /> Ver gravações</ButtonLink>
        </aside>
      </div>
    </FullPage>
  );
}
