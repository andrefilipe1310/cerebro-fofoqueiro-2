'use client';
// @path frontend/src/app/(dashboard)/cameras/page.tsx
// @owner frontend
// @responsibility Cadastro de câmeras, agrupadas por local
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { CameraActions } from '@/components/features/cameras/CameraActions';
import { CameraFormModal } from '@/components/features/cameras/CameraForm';
import { StatusBadge } from '@/components/features/cameras/StatusBadge';
import { Thumb } from '@/components/features/cameras/Thumb';
import { Button } from '@/components/ui/Button';
import { inputClass } from '@/components/ui/Field';
import { EmptyState, LoadError, PageHeader, Segmented, Skeleton } from '@/components/ui/Page';
import { useCameras, useHealth, useLocationNames } from '@/lib/hooks/useCameras';
import { useQueryParams } from '@/lib/hooks/useQueryParams';
import { groupByPlace, matches } from '@/lib/utils/cameras';
import { cn } from '@/lib/utils/cn';
import { formatRelative } from '@/lib/utils/date';
import { PLANS } from '@/lib/utils/labels';
import { useAuthStore, usePermissions } from '@/stores/auth.store';
import type { Camera, CameraHealth } from '@/types';

const FILTERS = [
  { value: 'ALL', label: 'Todas' },
  { value: 'ONLINE', label: 'No ar' },
  { value: 'UNKNOWN', label: 'Conectando' },
  { value: 'OFFLINE', label: 'Fora do ar' },
];

export default function CamerasPage() {
  const [params, setParams] = useQueryParams();
  const { data: cameras, isError, refetch } = useCameras();
  const health = useHealth();
  const places = useLocationNames();
  const org = useAuthStore((s) => s.org);
  const { canOperate } = usePermissions();

  const search = params.get('q') ?? '';
  const status = params.get('status') ?? 'ALL';
  const full = !!cameras && !!org && cameras.length >= org.max_cameras;
  const groups = groupByPlace((cameras ?? []).filter((c) => status === 'ALL' || c.status === status), places)
    .map((group) => ({ ...group, cameras: group.cameras.filter((c) => matches(search, c.name, group.name)) }))
    .filter((group) => group.cameras.length);

  return (
    <>
      <PageHeader title="Câmeras" description={cameras && org && `${cameras.length} de ${org.max_cameras} do plano ${PLANS[org.plan]}${full ? '. Para adicionar outra, mude de plano ou exclua uma.' : ''}`}>
        {canOperate && <Button disabled={full} onClick={() => setParams({ new: '1' })}><Plus aria-hidden className="h-4 w-4" /> Adicionar câmera</Button>}
      </PageHeader>

      {!cameras ? (isError ? <LoadError what="as câmeras" onRetry={refetch} /> : <Skeleton />) : !cameras.length ? (
        <EmptyState title="Nenhuma câmera cadastrada">
          {canOperate ? 'Tenha em mãos o endereço RTSP da câmera, que fica no aplicativo ou no manual do fabricante.' : 'Peça a um administrador para cadastrar a primeira.'}
        </EmptyState>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap gap-3">
            <input type="search" name="q" aria-label="Buscar câmera" autoComplete="off" placeholder="Buscar por nome ou local…" value={search} onChange={(e) => setParams({ q: e.target.value })} className={cn(inputClass, 'sm:max-w-xs')} />
            <Segmented label="Estado" options={FILTERS} value={status} onChange={(value) => setParams({ status: value === 'ALL' ? null : value })} />
          </div>
          {!groups.length ? (
            <EmptyState title="Nenhuma câmera com esses filtros" action={<Button variant="secondary" onClick={() => setParams({ q: null, status: null })}>Limpar filtros</Button>} />
          ) : groups.map((group) => (
            <section key={group.id} className="mb-8">
              <h2 className="mb-3 font-display text-lg font-semibold">{group.name} <span className="font-sans text-sm font-normal text-muted-foreground">{group.cameras.length}</span></h2>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] sm:gap-4">
                {group.cameras.map((camera) => (
                  <li key={camera.id} className="group relative overflow-hidden rounded-lg border bg-card transition-colors hover:border-input">
                    <Thumb camera={camera} className="w-full rounded-none" />
                    <div className="flex items-start gap-2 py-3 pl-3 pr-1 sm:pl-4 sm:pr-2">
                      <div className="min-w-0 flex-1">
                        {/* O link cobre o cartão inteiro; o menu fica por cima */}
                        <Link href={`/cameras/${camera.id}`} className="block truncate font-medium after:absolute after:inset-0 after:rounded-lg focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-primary">{camera.name}</Link>
                        <p className="mt-1 flex flex-wrap gap-x-3 text-sm"><StatusBadge status={camera.status} /><RecordingNote camera={camera} health={health.get(camera.id)} /></p>
                      </div>
                      <div className="relative z-10"><CameraActions camera={camera} /></div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}

      <CameraFormModal camera={null} open={params.get('new') === '1' && canOperate} onClose={() => setParams({ new: null })} />
    </>
  );
}

function RecordingNote({ camera, health }: { camera: Camera; health?: CameraHealth }) {
  let note = 'Gravando';
  if (!camera.recording_enabled) note = 'Sem gravar';
  else if (camera.status === 'OFFLINE') note = health?.last_seen_at ? formatRelative(health.last_seen_at) : 'Nunca conectou';
  else if (camera.status === 'UNKNOWN') note = 'Aguardando imagem';
  return <span className="truncate text-muted-foreground">{note}</span>;
}
