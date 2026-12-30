'use client';
// @path frontend/src/app/(dashboard)/recordings/page.tsx
// @owner frontend
// @responsibility Rever a gravação de uma câmera em qualquer horário de um dia
import { Camera as Photo, ChevronLeft, ChevronRight, Download, Maximize, Pause, Play, RotateCcw, RotateCw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CameraPanel } from '@/components/features/cameras/CameraPanel';
import { ClipModal } from '@/components/features/timeline/ClipModal';
import { TimelineBar } from '@/components/features/timeline/TimelineBar';
import { Button, Spinner } from '@/components/ui/Button';
import { inputClass } from '@/components/ui/Field';
import { EmptyState, FullPage, LoadError, PageHeader, Segmented, Skeleton } from '@/components/ui/Page';
import { recordingsApi } from '@/lib/api/recordings';
import { useCameras } from '@/lib/hooks/useCameras';
import { usePlayback } from '@/lib/hooks/usePlayback';
import { useQueryParams } from '@/lib/hooks/useQueryParams';
import { byName } from '@/lib/utils/cameras';
import { cn } from '@/lib/utils/cn';
import { dayBounds, formatDay, formatDuration, formatTime, toDateInput } from '@/lib/utils/date';
import { saveFrame } from '@/lib/utils/file';
import { toggleFullscreen } from '@/lib/utils/fullscreen';
import { usePermissions } from '@/stores/auth.store';
import type { Camera } from '@/types';

const ZOOMS = [
  { value: '24', label: '24 h' },
  { value: '6', label: '6 h' },
  { value: '1', label: '1 h' },
];
const RATES = [1, 2, 4, 8];

export default function RecordingsPage() {
  const [params, setParams] = useQueryParams();
  const { data: cameras, isError, refetch } = useCameras();

  if (!cameras) return isError ? <LoadError what="as câmeras" onRetry={refetch} /> : <Skeleton />;
  if (!cameras.length) return <EmptyState title="Nenhuma câmera cadastrada">As gravações começam assim que uma câmera entra no ar.</EmptyState>;

  const sorted = [...cameras].sort(byName);
  const camera = cameras.find((c) => c.id === params.get('camera')) ?? sorted.find((c) => c.status === 'ONLINE') ?? sorted[0];
  const at = Number(params.get('at')) || null;
  const today = toDateInput(new Date());
  const date = params.get('date') ?? (at ? toDateInput(new Date(at)) : today);
  const moveDay = (days: number) => {
    const [start] = dayBounds(date);
    start.setDate(start.getDate() + days);
    setParams({ date: toDateInput(start), at: null });
  };
  const watch = (id: string) => setParams({ camera: id, date, at: null });

  return (
    <FullPage>
      <PageHeader title="Gravações" slim titleInTab>
        <select aria-label="Câmera" value={camera.id} onChange={(e) => watch(e.target.value)} className={cn(inputClass, 'w-full sm:w-64 lg:hidden')}>
          {sorted.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <div className="flex items-center gap-1">
          <Button variant="secondary" icon aria-label="Dia anterior" onClick={() => moveDay(-1)}><ChevronLeft aria-hidden className="h-4 w-4" /></Button>
          <input type="date" aria-label="Dia" value={date} max={today} onChange={(e) => e.target.value && setParams({ date: e.target.value, at: null })} className={cn(inputClass, 'w-40')} />
          <Button variant="secondary" icon aria-label="Próximo dia" disabled={date >= today} onClick={() => moveDay(1)}><ChevronRight aria-hidden className="h-4 w-4" /></Button>
          {date !== today && <Button variant="ghost" onClick={() => setParams({ date: null, at: null })}>Hoje</Button>}
        </div>
        <p className="ml-2 hidden font-semibold first-letter:uppercase lg:block">{formatDay(dayBounds(date)[0])}</p>
      </PageHeader>
      <div className="flex min-h-0 flex-1 gap-4 lg:px-4 lg:pb-7">
        <DayPlayer key={`${camera.id} ${date}`} camera={camera} date={date} initial={at} />
        <CameraPanel cameras={cameras} selected={camera.id} onSelect={(c) => watch(c.id)} className="hidden lg:flex" />
      </div>
    </FullPage>
  );
}

function DayPlayer({ camera, date, initial }: { camera: Camera; date: string; initial: number | null }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [zoom, setZoom] = useState<string>('24');
  const [clipStart, setClipStart] = useState<number | null>(null);
  const { canOperate } = usePermissions();
  const day = useMemo(() => dayBounds(date), [date]);
  const isToday = date === toDateInput(new Date());

  const { data, isError, refetch } = useQuery({
    queryKey: ['timeline', camera.id, date],
    queryFn: () => recordingsApi.timeline(camera.id, day[0], isToday ? new Date() : day[1]),
    refetchInterval: isToday ? 30_000 : false,
  });
  const segments = useMemo(() => data?.segments ?? [], [data]);
  const { status, message, position, rate, seek, setRate, toggle } = usePlayback(videoRef, camera.id, segments);

  // Quem chega por um alerta quer ver aquele momento, não procurar na linha
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !initial || !segments.length) return;
    started.current = true;
    seek(initial);
  }, [initial, segments, seek]);

  if (isError && !data) return <div className="flex-1"><LoadError what="as gravações" onRetry={refetch} /></div>;

  const empty = data && !segments.length;
  const active = position != null;
  const busy = status === 'loading';

  return (
    <div className="dark flex min-w-0 flex-1 flex-col bg-bar text-foreground">
      <div ref={frameRef} className="relative aspect-video overflow-hidden bg-stage lg:aspect-auto lg:min-h-0 lg:flex-1">
        <video ref={videoRef} muted playsInline crossOrigin="anonymous" aria-label={`Gravação de ${camera.name}`} className={cn('absolute inset-0 h-full w-full object-contain', !active && 'invisible')} onClick={toggle} />
        {/* crossOrigin acima: sem ele o navegador proíbe salvar a foto, porque o vídeo vem de outro endereço */}
        <span className="absolute left-0 top-0 max-w-[60%] truncate bg-black/75 px-2.5 py-1.5 text-sm leading-tight font-medium text-white">{camera.name}</span>
        {active && <span className="absolute right-0 top-0 bg-black/75 px-2.5 py-1.5 text-sm font-semibold leading-tight tabular-nums text-white">{formatTime(new Date(position))}</span>}
        <div aria-live="polite" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-white/80">
          {!data ? <Spinner className="h-6 w-6" />
            : empty ? (
              <>
                <p className="font-medium text-white">Nada gravado neste dia</p>
                <p>{camera.recording_enabled ? 'A câmera estava fora do ar ou o prazo de guarda já passou.' : 'A gravação está desligada nesta câmera.'}</p>
              </>
            )
            : status === 'idle' ? <p>Escolha um horário na linha do tempo</p>
            : busy ? <Spinner className="h-6 w-6" />
            : status === 'ended' ? <p className="rounded bg-black/70 px-3 py-2">Fim da gravação deste dia</p>
            : status === 'error' ? <p className="rounded bg-black/70 px-3 py-2">{message}</p>
            : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-3 pb-4 pt-3 lg:px-4">
        <Button icon disabled={!active && !segments.length} aria-label={status === 'playing' ? 'Pausar' : 'Reproduzir'} onClick={() => (active ? toggle() : seek(Date.parse(segments[segments.length - 1].start)))}>
          {status === 'playing' ? <Pause aria-hidden className="h-4 w-4" /> : <Play aria-hidden className="h-4 w-4" />}
        </Button>
        <Button variant="secondary" disabled={!active} onClick={() => active && seek(position - 10_000)}><RotateCcw aria-hidden className="h-4 w-4" /><span><span className="sr-only">Voltar </span>10 s</span></Button>
        <Button variant="secondary" disabled={!active} onClick={() => active && seek(position + 10_000)}><RotateCw aria-hidden className="h-4 w-4" /><span><span className="sr-only">Avançar </span>10 s</span></Button>
        <Segmented label="Velocidade" options={RATES.map((r) => ({ value: String(r), label: `${r}×` }))} value={String(rate)} onChange={(r) => setRate(Number(r))} />
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <Segmented label="Zoom da linha do tempo" options={ZOOMS} value={zoom} onChange={setZoom} />
          <Button variant="secondary" icon disabled={!active} title="Salvar foto" aria-label="Salvar foto" onClick={() => active && videoRef.current && saveFrame(videoRef.current, camera.name, new Date(position))}><Photo aria-hidden className="h-4 w-4" /></Button>
          <Button variant="secondary" icon disabled={!active} title="Tela cheia" aria-label="Tela cheia" onClick={() => toggleFullscreen(frameRef.current)}><Maximize aria-hidden className="h-4 w-4" /></Button>
          {canOperate && (
            <Button variant="secondary" disabled={!active} onClick={() => { videoRef.current?.pause(); setClipStart(position); }}><Download aria-hidden className="h-4 w-4" /> Baixar trecho</Button>
          )}
        </div>
      </div>

      <div className="px-3 pb-3 lg:px-4">
        <TimelineBar day={day} segments={segments} position={position} hours={Number(zoom) as 24 | 6 | 1} onSeek={seek} />
        <p className="mt-2 text-sm text-muted-foreground">{data && !empty ? `${formatDuration(data.recorded_seconds)} gravados neste dia. Clique na faixa ou use as setas do teclado.` : '\u00a0'}</p>
      </div>

      {clipStart != null && <ClipModal camera={camera} start={clipStart} segments={segments} onClose={() => setClipStart(null)} />}
    </div>
  );
}
