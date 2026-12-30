'use client';
// @path frontend/src/app/(dashboard)/mosaic/page.tsx
// @owner frontend
// @responsibility Tela principal: todas as câmeras ao vivo, com ampliação, rodízio e tela cheia
import { ChevronLeft, ChevronRight, Maximize, PanelRightClose, PanelRightOpen, Repeat } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { CameraPanel } from '@/components/features/cameras/CameraPanel';
import { LivePlayer } from '@/components/features/cameras/LivePlayer';
import { Button, ButtonLink } from '@/components/ui/Button';
import { inputClass } from '@/components/ui/Field';
import { EmptyState, FullPage, LoadError, PageHeader, Segmented, Skeleton } from '@/components/ui/Page';
import { useCameras, useHealth, useLocations } from '@/lib/hooks/useCameras';
import { useQueryParams } from '@/lib/hooks/useQueryParams';
import { useStoredFlag } from '@/lib/hooks/useStoredFlag';
import { byName } from '@/lib/utils/cameras';
import { cn } from '@/lib/utils/cn';
import { toggleFullscreen } from '@/lib/utils/fullscreen';
import { usePermissions } from '@/stores/auth.store';
import type { Camera } from '@/types';

const SIZES = [
  { value: 'auto', label: 'Todas' },
  { value: '1', label: '1' },
  { value: '4', label: '4' },
  { value: '9', label: '9' },
  { value: '16', label: '16' },
];
/** Mais que isso ao mesmo tempo pesa no computador e deixa cada imagem pequena demais. */
const MAX_PER_PAGE = 16;
const AROUND_FOCUS = 7;
const REMEMBERED_SIZE = 'mosaic-size';
const ROTATION = 20_000;

/**
 * As fora do ar vão para o fim, mas só ao abrir a tela: depois disso ninguém muda de lugar,
 * porque quem vigia decora a posição de cada câmera.
 */
function useStableOrder(cameras: Camera[] | undefined): Camera[] {
  const positions = useRef(new Map<string, number>());
  const fresh = (cameras ?? []).filter((c) => !positions.current.has(c.id));
  fresh
    .sort((a, b) => Number(a.status === 'OFFLINE') - Number(b.status === 'OFFLINE') || byName(a, b))
    .forEach((c) => positions.current.set(c.id, positions.current.size));
  return [...(cameras ?? [])].sort((a, b) => positions.current.get(a.id)! - positions.current.get(b.id)!);
}

export default function LivePage() {
  const [params, setParams] = useQueryParams();
  const wallRef = useRef<HTMLDivElement>(null);
  const { data: cameras, isError, refetch } = useCameras();
  const { data: locations = [] } = useLocations();
  const health = useHealth();
  const { canOperate } = usePermissions();
  const [panelOpen, togglePanel] = useStoredFlag('lista-cameras', true);
  const ordered = useStableOrder(cameras);

  const size = SIZES.find((s) => s.value === params.get('size'))?.value ?? 'auto';
  const location = params.get('location') ?? '';
  const rotating = params.get('rotate') === '1';

  useEffect(() => {
    const remembered = localStorage.getItem(REMEMBERED_SIZE);
    if (remembered && !new URLSearchParams(window.location.search).get('size')) setParams({ size: remembered });
  }, [setParams]);

  const matching = ordered.filter((c) => !location || c.location_id === location);
  const perPage = size === 'auto' ? Math.min(Math.max(matching.length, 1), MAX_PER_PAGE) : Number(size);
  const pages = Math.max(1, Math.ceil(matching.length / perPage));
  const page = Math.min(Number(params.get('page') ?? 0), pages - 1);
  const shown = matching.slice(page * perPage, (page + 1) * perPage);
  const goTo = (next: number) => setParams({ page: String((next + pages) % pages) });

  const focused = ordered.find((c) => c.id === params.get('focus'));
  const focus = (camera: Camera | null) => setParams({ focus: camera?.id ?? null, rotate: null });
  const tiles = focused ? [focused, ...shown.filter((c) => c.id !== focused.id).slice(0, AROUND_FOCUS)] : shown;

  useEffect(() => {
    if (!rotating || pages < 2) return;
    const timer = setTimeout(() => setParams({ page: String((page + 1) % pages) }), ROTATION);
    return () => clearTimeout(timer);
  }, [rotating, page, pages, setParams]);

  useEffect(() => {
    if (!focused) return;
    const onKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && !document.fullscreenElement && setParams({ focus: null });
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focused, setParams]);

  if (!cameras) return isError ? <LoadError what="as câmeras" onRetry={refetch} /> : <Skeleton />;
  if (!cameras.length) {
    return (
      <EmptyState title="Cadastre a primeira câmera" action={canOperate && <ButtonLink href="/cameras?new=1">Adicionar câmera</ButtonLink>}>
        {canOperate ? 'Você precisa do endereço RTSP dela, que fica no aplicativo ou no manual do fabricante. Dá para testar a conexão antes de salvar.' : 'Peça a um administrador para cadastrar a primeira.'}
      </EmptyState>
    );
  }

  const others = tiles.length - 1;
  const columns = focused ? (others ? 4 : 1) : Math.ceil(Math.sqrt(pages > 1 ? perPage : tiles.length));
  const rows = focused ? (!others ? 1 : others > 3 ? 4 : 3) : Math.ceil((pages > 1 ? perPage : tiles.length) / columns);
  const PanelIcon = panelOpen ? PanelRightClose : PanelRightOpen;

  return (
    <FullPage>
      <PageHeader title="Ao vivo" slim titleInTab>
        {locations.length > 1 && (
          <select aria-label="Local" value={location} onChange={(e) => setParams({ location: e.target.value, page: null })} className={cn(inputClass, 'w-auto')}>
            <option value="">Todos os locais</option>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        )}
        <Segmented
          label="Câmeras por tela"
          options={SIZES}
          value={size}
          onChange={(value) => {
            localStorage.setItem(REMEMBERED_SIZE, value);
            setParams({ size: value, page: null, focus: null });
          }}
        />
        <Button variant="secondary" icon className="hidden lg:ml-auto lg:inline-flex" onClick={() => toggleFullscreen(wallRef.current)} aria-label="Tela cheia" title="Tela cheia"><Maximize aria-hidden className="h-4 w-4" /></Button>
        <Button variant="secondary" icon className="hidden lg:inline-flex" aria-pressed={panelOpen} onClick={togglePanel} aria-label={panelOpen ? 'Esconder lista de câmeras' : 'Mostrar lista de câmeras'} title={panelOpen ? 'Esconder lista' : 'Mostrar lista'}><PanelIcon aria-hidden className="h-4 w-4" /></Button>
      </PageHeader>

      <div className="flex min-h-0 flex-1 gap-4 lg:px-4 lg:pb-7">
        <div ref={wallRef} className="dark flex min-w-0 flex-1 flex-col text-foreground lg:bg-stage [&:fullscreen]:overflow-y-auto [&:fullscreen]:bg-stage [&:fullscreen]:p-2">
          {!matching.length ? <p className="m-auto p-8 text-sm text-muted-foreground">Nenhuma câmera neste local.</p> : (
            <div
              className="grid min-h-0 flex-1 gap-2 lg:gap-0.5 lg:bg-border lg:[grid-template-columns:repeat(var(--colunas),minmax(0,1fr))] lg:[grid-template-rows:repeat(var(--linhas),minmax(0,1fr))]"
              style={{ '--colunas': columns, '--linhas': rows } as React.CSSProperties}
            >
              {/* A ampliada só muda de tamanho e de lugar pelo CSS: tirá-la da lista derrubaria o vídeo */}
              {[...tiles].sort((a, b) => ordered.indexOf(a) - ordered.indexOf(b)).map((camera) => {
                const big = camera.id === focused?.id;
                return (
                  <LivePlayer
                    key={camera.id}
                    camera={camera}
                    lastSeenAt={health.get(camera.id)?.last_seen_at}
                    onSelect={() => focus(big ? null : camera)}
                    selected={big}
                    className={cn('aspect-video lg:aspect-auto', big && 'order-first lg:order-none', big && others > 0 && 'lg:col-span-3 lg:col-start-1 lg:row-span-3 lg:row-start-1')}
                  />
                );
              })}
              {!focused && Array.from({ length: columns * rows - tiles.length }, (_, i) => <div key={i} className="hidden bg-stage lg:block" />)}
            </div>
          )}
          {pages > 1 && (
            <nav aria-label="Páginas de câmeras" className="flex shrink-0 items-center justify-center gap-2 py-1.5 text-sm">
              <Button variant="ghost" icon small onClick={() => goTo(page - 1)} aria-label="Câmeras anteriores"><ChevronLeft aria-hidden className="h-4 w-4" /></Button>
              <span className="tabular-nums text-muted-foreground">Tela {page + 1} de {pages}</span>
              <Button variant="ghost" icon small onClick={() => goTo(page + 1)} aria-label="Próximas câmeras"><ChevronRight aria-hidden className="h-4 w-4" /></Button>
              <Button variant={rotating ? 'primary' : 'ghost'} small aria-pressed={rotating} onClick={() => setParams({ rotate: rotating ? null : '1', focus: null })}>
                <Repeat aria-hidden className="h-4 w-4" /> {rotating ? 'Parar rodízio' : 'Trocar a cada 20 s'}
              </Button>
            </nav>
          )}
        </div>
        <CameraPanel cameras={cameras} selected={focused?.id} onSelect={(camera) => focus(camera.id === focused?.id ? null : camera)} className={cn('hidden', panelOpen && 'lg:flex')} />
      </div>
    </FullPage>
  );
}
