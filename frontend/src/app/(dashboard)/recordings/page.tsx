'use client';
// @path frontend/src/app/(dashboard)/recordings/page.tsx
// @owner frontend
// @responsibility Rever a gravação de uma câmera em qualquer horário de um dia
import { Camera as Photo, ChevronLeft, ChevronRight, Download, Maximize, Pause, Play, RotateCcw, RotateCw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ClipModal } from '@/components/features/timeline/ClipModal';
import { TimelineBar } from '@/components/features/timeline/TimelineBar';
import { Button, Spinner } from '@/components/ui/Button';
import { inputClass } from '@/components/ui/Field';
import { EmptyState, LoadError, PageHeader, Segmented, Skeleton } from '@/components/ui/Page';
import { recordingsApi } from '@/lib/api/recordings';
import { useCameras } from '@/lib/hooks/useCameras';
import { usePlayback } from '@/lib/hooks/usePlayback';
import { useQueryParams } from '@/lib/hooks/useQueryParams';
import { cn } from '@/lib/utils/cn';
import { dayBounds, formatDay, formatDuration, formatTime, toDateInput } from '@/lib/utils/date';
import { saveFrame } from '@/lib/utils/file';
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

  if (isError) return <LoadError what="as câmeras" onRetry={refetch} />;
  if (!cameras) return <Skeleton />;
  if (!cameras.length) return <EmptyState title="Nenhuma câmera cadastrada">As gravações começam assim que uma câmera entra no ar.</EmptyState>;

  const sorted = [...cameras].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const camera = cameras.find((c) => c.id === params.get('camera')) ?? sorted.find((c) => c.status === 'ONLINE') ?? sorted[0];
  const at = Number(params.get('at')) || null;
  const today = toDateInput(new Date());
  const date = params.get('date') ?? (at ? toDateInput(new Date(at)) : today);
  const moveDay = (days: number) => {
    const [start] = dayBounds(date);
    start.setDate(start.getDate() + days);
    setParams({ date: toDateInput(start), at: null });
  };

  return (
    <>
      <PageHeader title="Gravações" description={<span className="first-letter:uppercase inline-block">{formatDay(dayBounds(date)[0])}</span>}>
        <select aria-label="Câmera" value={camera.id} onChange={(e) => setParams({ camera: e.target.value, at: null })} className={cn(inputClass, 'w-full sm:w-64')}>
          {sorted.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <div className="flex items-center gap-1">
          <Button variant="secondary" icon aria-label="Dia anterior" onClick={() => moveDay(-1)}><ChevronLeft aria-hidden className="h-4 w-4" /></Button>
          <input type="date" aria-label="Dia" value={date} max={today} onChange={(e) => e.target.value && setParams({ date: e.target.value, at: null })} className={cn(inputClass, 'w-40')} />
          <Button variant="secondary" icon aria-label="Próximo dia" disabled={date >= today} onClick={() => moveDay(1)}><ChevronRight aria-hidden className="h-4 w-4" /></Button>
        </div>
      </PageHeader>
      <DayPlayer key={`${camera.id} ${date}`} camera={camera} date={date} initial={at} />
    </>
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

  if (isError) return <LoadError what="as gravações" onRetry={refetch} />;

  const empty = data && !segments.length;
  const active = position != null;
  const busy = status === 'loading';

  return (
    <div className="mx-auto max-w-6xl">
      <div ref={frameRef} className="relative aspect-video max-h-[calc(100dvh-24rem)] min-h-52 w-full overflow-hidden rounded-md border bg-black">
        <video ref={videoRef} muted playsInline crossOrigin="anonymous" aria-label={`Gravação de ${camera.name}`} className={cn('h-full w-full object-contain', !active && 'invisible')} onClick={toggle} />
        {/* crossOrigin acima: sem ele o navegador proíbe salvar a foto, porque o vídeo vem de outro endereço */}
        {active && <span className="absolute left-3 top-3 rounded bg-black/70 px-2 py-1 font-mono text-sm tabular-nums text-white">{formatTime(new Date(position))}</span>}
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

      <div className="mb-3 mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{data && !empty && `${formatDuration(data.recorded_seconds)} gravados`}</p>
        <Segmented label="Zoom da linha do tempo" options={ZOOMS} value={zoom} onChange={setZoom} />
      </div>
      <TimelineBar day={day} segments={segments} position={position} hours={Number(zoom) as 24 | 6 | 1} onSeek={seek} />

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button icon disabled={!active && !segments.length} aria-label={status === 'playing' ? 'Pausar' : 'Reproduzir'} onClick={() => (active ? toggle() : seek(Date.parse(segments[segments.length - 1].start)))}>
          {status === 'playing' ? <Pause aria-hidden className="h-4 w-4" /> : <Play aria-hidden className="h-4 w-4" />}
        </Button>
        <Button variant="secondary" disabled={!active} onClick={() => active && seek(position - 10_000)} aria-label="Voltar 10 segundos"><RotateCcw aria-hidden className="h-4 w-4" /> 10 s</Button>
        <Button variant="secondary" disabled={!active} onClick={() => active && seek(position + 10_000)} aria-label="Avançar 10 segundos"><RotateCw aria-hidden className="h-4 w-4" /> 10 s</Button>
        <Segmented label="Velocidade" options={RATES.map((r) => ({ value: String(r), label: `${r}×` }))} value={String(rate)} onChange={(r) => setRate(Number(r))} />
        <div className="flex gap-2 sm:ml-auto">
          <Button variant="secondary" icon disabled={!active} title="Salvar foto" aria-label="Salvar foto" onClick={() => active && videoRef.current && saveFrame(videoRef.current, camera.name, new Date(position))}><Photo aria-hidden className="h-4 w-4" /></Button>
          <Button variant="secondary" icon disabled={!active} title="Tela cheia" aria-label="Tela cheia" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : frameRef.current?.requestFullscreen())}><Maximize aria-hidden className="h-4 w-4" /></Button>
          {canOperate && (
            <Button variant="secondary" disabled={!active} onClick={() => { videoRef.current?.pause(); setClipStart(position); }}><Download aria-hidden className="h-4 w-4" /> Baixar trecho</Button>
          )}
        </div>
      </div>

      {clipStart != null && <ClipModal camera={camera} start={clipStart} segments={segments} onClose={() => setClipStart(null)} />}
    </div>
  );
}
