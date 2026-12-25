'use client';
// @path frontend/src/app/(dashboard)/mosaic/page.tsx
// @owner frontend
// @responsibility Parede de câmeras ao vivo, com páginas, filtro por local e modo de tela cheia
import { ChevronLeft, ChevronRight, Maximize } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { LivePlayer } from '@/components/features/cameras/LivePlayer';
import { Button, ButtonLink } from '@/components/ui/Button';
import { inputClass } from '@/components/ui/Field';
import { EmptyState, LoadError, PageHeader, Segmented, Skeleton } from '@/components/ui/Page';
import { useCameras, useHealth, useLocations } from '@/lib/hooks/useCameras';
import { useQueryParams } from '@/lib/hooks/useQueryParams';
import { cn } from '@/lib/utils/cn';
import { usePermissions } from '@/stores/auth.store';

const SIZES = [
  { value: '1', label: '1', columns: 'sm:grid-cols-1' },
  { value: '4', label: '4', columns: 'sm:grid-cols-2' },
  { value: '9', label: '9', columns: 'sm:grid-cols-2 lg:grid-cols-3' },
  { value: '16', label: '16', columns: 'sm:grid-cols-2 lg:grid-cols-4' },
];
const REMEMBERED_SIZE = 'mosaic-size';
const ROTATION = 20_000;

export default function MosaicPage() {
  const [params, setParams] = useQueryParams();
  const wallRef = useRef<HTMLDivElement>(null);
  const { data: cameras, isError, refetch } = useCameras();
  const { data: locations = [] } = useLocations();
  const health = useHealth();
  const { canOperate } = usePermissions();

  const size = SIZES.find((s) => s.value === params.get('size')) ?? SIZES[1];
  const location = params.get('location') ?? '';
  const rotating = params.get('rotate') === '1';

  useEffect(() => {
    const remembered = localStorage.getItem(REMEMBERED_SIZE);
    if (remembered && !new URLSearchParams(window.location.search).get('size')) setParams({ size: remembered });
  }, [setParams]);

  const matching = (cameras ?? [])
    .filter((c) => !location || c.location_id === location)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const perPage = Number(size.value);
  const pages = Math.max(1, Math.ceil(matching.length / perPage));
  const page = Math.min(Number(params.get('page') ?? 0), pages - 1);
  const goTo = (next: number) => setParams({ page: String((next + pages) % pages) });

  useEffect(() => {
    if (!rotating || pages < 2) return;
    const timer = setTimeout(() => setParams({ page: String((page + 1) % pages) }), ROTATION);
    return () => clearTimeout(timer);
  }, [rotating, page, pages, setParams]);

  if (isError) return <LoadError what="as câmeras" onRetry={refetch} />;
  if (!cameras) return <Skeleton />;
  if (!cameras.length) {
    return <EmptyState title="Nenhuma câmera para mostrar" action={canOperate && <ButtonLink href="/cameras?new=1">Adicionar câmera</ButtonLink>} />;
  }

  return (
    <>
      <PageHeader title="Mosaico">
        {locations.length > 1 && (
          <select aria-label="Local" value={location} onChange={(e) => setParams({ location: e.target.value, page: null })} className={cn(inputClass, 'w-auto')}>
            <option value="">Todos os locais</option>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        )}
        <Segmented
          label="Câmeras por tela"
          options={SIZES}
          value={size.value}
          onChange={(value) => {
            localStorage.setItem(REMEMBERED_SIZE, value);
            setParams({ size: value, page: null });
          }}
        />
        <Button variant="secondary" onClick={() => wallRef.current?.requestFullscreen()}><Maximize aria-hidden className="h-4 w-4" /> Tela cheia</Button>
      </PageHeader>

      {!matching.length ? <EmptyState title="Nenhuma câmera neste local" /> : (
        <div ref={wallRef} className="bg-background [&:fullscreen]:flex [&:fullscreen]:flex-col [&:fullscreen]:justify-center [&:fullscreen]:overflow-y-auto [&:fullscreen]:p-3">
          <div className={cn('grid gap-2', size.columns)}>
            {matching.slice(page * perPage, (page + 1) * perPage).map((camera) => (
              <LivePlayer key={camera.id} camera={camera} lastSeenAt={health.get(camera.id)?.last_seen_at} linked />
            ))}
          </div>
          {pages > 1 && (
            <nav aria-label="Páginas do mosaico" className="mt-3 flex items-center justify-center gap-3 text-sm">
              <Button variant="secondary" icon small onClick={() => goTo(page - 1)} aria-label="Câmeras anteriores"><ChevronLeft aria-hidden className="h-4 w-4" /></Button>
              <span className="tabular-nums text-muted-foreground">Tela {page + 1} de {pages}</span>
              <Button variant="secondary" icon small onClick={() => goTo(page + 1)} aria-label="Próximas câmeras"><ChevronRight aria-hidden className="h-4 w-4" /></Button>
              <Button variant={rotating ? 'primary' : 'secondary'} small aria-pressed={rotating} onClick={() => setParams({ rotate: rotating ? null : '1' })}>
                {rotating ? 'Parar rodízio' : 'Trocar a cada 20 s'}
              </Button>
            </nav>
          )}
        </div>
      )}
    </>
  );
}
