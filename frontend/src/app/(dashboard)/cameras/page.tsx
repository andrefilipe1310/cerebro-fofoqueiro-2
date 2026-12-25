'use client';
// @path frontend/src/app/(dashboard)/cameras/page.tsx
// @owner frontend
// @responsibility Lista e cadastro de câmeras
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { CameraActions } from '@/components/features/cameras/CameraActions';
import { CameraFormModal } from '@/components/features/cameras/CameraForm';
import { StatusBadge } from '@/components/features/cameras/StatusBadge';
import { Button } from '@/components/ui/Button';
import { inputClass } from '@/components/ui/Field';
import { EmptyState, LoadError, PageHeader, Segmented, Skeleton } from '@/components/ui/Page';
import { useCameras, useHealth, useLocationNames } from '@/lib/hooks/useCameras';
import { useQueryParams } from '@/lib/hooks/useQueryParams';
import { cn } from '@/lib/utils/cn';
import { formatRelative } from '@/lib/utils/date';
import { PLANS } from '@/lib/utils/labels';
import { useAuthStore, usePermissions } from '@/stores/auth.store';
import type { Camera, CameraHealth } from '@/types';

const FILTERS = [
  { value: 'ALL', label: 'Todas' },
  { value: 'ONLINE', label: 'No ar' },
  { value: 'OFFLINE', label: 'Fora do ar' },
];

const simplify = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function CamerasPage() {
  const [params, setParams] = useQueryParams();
  const { data: cameras, isError, refetch } = useCameras();
  const health = useHealth();
  const locations = useLocationNames();
  const org = useAuthStore((s) => s.org);
  const { canOperate } = usePermissions();

  const search = params.get('q') ?? '';
  const status = params.get('status') ?? 'ALL';
  const full = !!cameras && !!org && cameras.length >= org.max_cameras;
  const placeOf = (camera: Camera) => locations.get(camera.location_id ?? '') ?? '';
  const visible = cameras?.filter(
    (c) => (status === 'ALL' || c.status === status) && simplify(`${c.name} ${placeOf(c)}`).includes(simplify(search))
  );

  return (
    <>
      <PageHeader title="Câmeras" description={cameras && org && `${cameras.length} de ${org.max_cameras} do plano ${PLANS[org.plan]}${full ? '. Para adicionar outra, mude de plano ou exclua uma.' : ''}`}>
        {canOperate && <Button disabled={full} onClick={() => setParams({ new: '1' })}><Plus aria-hidden className="h-4 w-4" /> Adicionar câmera</Button>}
      </PageHeader>

      {isError ? <LoadError what="as câmeras" onRetry={refetch} /> : !cameras || !visible ? <Skeleton /> : !cameras.length ? (
        <EmptyState title="Nenhuma câmera cadastrada">
          {canOperate ? 'Tenha em mãos o endereço RTSP da câmera, que fica no aplicativo ou no manual do fabricante.' : 'Peça a um administrador para cadastrar a primeira.'}
        </EmptyState>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-3">
            <input type="search" name="q" aria-label="Buscar câmera" autoComplete="off" placeholder="Buscar por nome ou local…" value={search} onChange={(e) => setParams({ q: e.target.value })} className={cn(inputClass, 'sm:max-w-xs')} />
            <Segmented label="Estado" options={FILTERS} value={status} onChange={(value) => setParams({ status: value === 'ALL' ? null : value })} />
          </div>
          {!visible.length ? (
            <EmptyState title="Nenhuma câmera com esses filtros" action={<Button variant="secondary" onClick={() => setParams({ q: null, status: null })}>Limpar filtros</Button>} />
          ) : (
            <ul className="divide-y rounded-lg border bg-card">
              {visible.map((camera) => (
                <li key={camera.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-3 md:grid-cols-[minmax(0,1fr)_9rem_minmax(0,16rem)_auto]">
                  <div className="min-w-0">
                    <Link href={`/cameras/${camera.id}`} className="block truncate rounded text-sm font-medium underline-offset-4 hover:underline">{camera.name}</Link>
                    <p className="truncate text-sm text-muted-foreground">{placeOf(camera) || 'Sem local'}</p>
                  </div>
                  <div className="row-start-2 mt-1 flex flex-wrap items-center gap-x-4 text-sm md:row-start-auto md:mt-0 md:contents">
                    <StatusBadge status={camera.status} />
                    <RecordingNote camera={camera} health={health.get(camera.id)} />
                  </div>
                  <div className="col-start-2 row-span-2 row-start-1 md:col-start-auto md:row-span-1 md:row-start-auto"><CameraActions camera={camera} /></div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <CameraFormModal camera={null} open={params.get('new') === '1' && canOperate} onClose={() => setParams({ new: null })} />
    </>
  );
}

function RecordingNote({ camera, health }: { camera: Camera; health?: CameraHealth }) {
  let note = 'Gravando';
  if (!camera.recording_enabled) note = 'Gravação desligada';
  else if (camera.status === 'OFFLINE') note = health?.last_seen_at ? `Vista ${formatRelative(health.last_seen_at)}` : 'Nunca conectou';
  else if (camera.status === 'UNKNOWN') note = 'Aguardando a primeira imagem';
  else if (health?.recording_confidence_score) note = `Gravou ${Math.floor(health.recording_confidence_score)}% do tempo`;
  return <span className="truncate text-muted-foreground">{note}</span>;
}
