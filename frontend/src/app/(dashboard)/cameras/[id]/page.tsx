'use client';
// @path frontend/src/app/(dashboard)/cameras/[id]/page.tsx
// @owner frontend
// @responsibility Uma câmera: ao vivo, estado e o que gravou nas últimas 24 horas
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { CameraActions } from '@/components/features/cameras/CameraActions';
import { LivePlayer } from '@/components/features/cameras/LivePlayer';
import { StatusBadge } from '@/components/features/cameras/StatusBadge';
import { DayStrip } from '@/components/features/timeline/DayStrip';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState, LoadError, PageHeader, Skeleton } from '@/components/ui/Page';
import { useCameras, useCoverage, useHealth, useLocationNames } from '@/lib/hooks/useCameras';
import { formatDuration, formatRelative } from '@/lib/utils/date';

export default function CameraPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: cameras, isError, refetch } = useCameras();
  const { data: coverage } = useCoverage();
  const health = useHealth().get(id);
  const locations = useLocationNames();

  if (isError) return <LoadError what="a câmera" onRetry={refetch} />;
  if (!cameras) return <Skeleton />;
  const camera = cameras.find((c) => c.id === id);
  if (!camera) {
    return <EmptyState title="Esta câmera não existe mais" action={<ButtonLink href="/cameras" variant="secondary">Ver todas as câmeras</ButtonLink>} />;
  }
  const timeline = coverage?.byCamera.get(id);

  return (
    <>
      <Link href="/cameras" className="mb-3 inline-flex items-center gap-2 rounded text-sm text-muted-foreground hover:text-foreground"><ArrowLeft aria-hidden className="h-4 w-4" /> Câmeras</Link>
      <PageHeader title={camera.name} description={locations.get(camera.location_id ?? '') ?? 'Sem local'}>
        <ButtonLink href={`/recordings?camera=${id}`} variant="secondary">Ver gravações</ButtonLink>
        <CameraActions camera={camera} onDeleted={() => router.replace('/cameras')} />
      </PageHeader>
      <div className="mx-auto max-w-6xl">
        <LivePlayer camera={camera} lastSeenAt={health?.last_seen_at} />
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 text-sm">
          <StatusBadge status={camera.status} />
          <p className="text-muted-foreground">
            {!camera.recording_enabled ? 'A gravação está desligada nesta câmera'
              : timeline && coverage ? `${formatDuration(timeline.recorded_seconds)} gravados nas últimas 24 horas`
              : health?.last_seen_at && `Vista ${formatRelative(health.last_seen_at)}`}
          </p>
        </div>
        {timeline && coverage && <DayStrip from={coverage.from} to={coverage.to} segments={timeline.segments} className="mt-3 h-8" />}
      </div>
    </>
  );
}
