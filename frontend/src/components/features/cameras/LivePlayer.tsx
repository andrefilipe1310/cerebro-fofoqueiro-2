'use client';
// @path frontend/src/components/features/cameras/LivePlayer.tsx
// @owner frontend
// @responsibility Vídeo ao vivo de uma câmera, com foto, tela cheia, reconexão e a última imagem enquanto não volta
import Link from 'next/link';
import { Camera as Photo, History, Maximize, SquareArrowOutUpRight, VideoOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Spinner } from '@/components/ui/Button';
import { useLiveStream } from '@/lib/hooks/useLiveStream';
import { cn } from '@/lib/utils/cn';
import { formatRelative, formatTime } from '@/lib/utils/date';
import { saveFrame } from '@/lib/utils/file';
import { toggleFullscreen } from '@/lib/utils/fullscreen';
import { rememberFrame, useLastFrame } from '@/lib/utils/lastFrame';
import { toast } from '@/stores/toast.store';
import type { Camera } from '@/types';
import { StatusDot } from './StatusBadge';

interface LivePlayerProps {
  camera: Camera;
  lastSeenAt?: string | null;
  /** Clique na imagem, usado no mosaico para ampliar. */
  onSelect?: () => void;
  selected?: boolean;
  className?: string;
}

const REMEMBER_EVERY = 5_000;
const control = 'flex h-9 w-9 items-center justify-center rounded-md bg-black/60 text-white hover:bg-black/85 focus-visible:ring-offset-0';

export function LivePlayer({ camera, lastSeenAt, onSelect, selected, className }: LivePlayerProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [attempt, setAttempt] = useState(0);
  const lastFrame = useLastFrame(camera.id);
  const offline = camera.status === 'OFFLINE';
  // Tenta mesmo com a câmera fora do ar: a situação demora até 30 s para mudar, e a imagem volta antes
  const state = useLiveStream(videoRef, camera.id, attempt);
  const playing = state.status === 'playing';

  useEffect(() => {
    if (!playing) return;
    const remember = () => videoRef.current && rememberFrame(camera.id, videoRef.current);
    remember();
    const timer = setInterval(remember, REMEMBER_EVERY);
    return () => clearInterval(timer);
  }, [playing, camera.id]);

  // No celular os botões ficam sempre à vista: no mosaico, sobram só abrir e tela cheia para não cobrir a imagem
  const onWall = onSelect && '[@media(hover:none)]:hidden';

  const takePhoto = () => {
    if (!videoRef.current || !saveFrame(videoRef.current, camera.name, new Date())) toast('error', 'Ainda não há imagem para salvar.');
  };

  return (
    <div ref={frameRef} className={cn('dark group relative overflow-hidden rounded-md bg-stage text-foreground', className)}>
      <video
        ref={videoRef}
        muted
        autoPlay
        playsInline
        aria-label={`Vídeo ao vivo de ${camera.name}`}
        className={cn('absolute inset-0 h-full w-full object-contain', !playing && 'invisible')}
      />

      {!playing && (
        <>
          {lastFrame
            // eslint-disable-next-line @next/next/no-img-element -- imagem gerada no próprio navegador
            ? <img src={lastFrame.url} alt="" className="absolute inset-0 h-full w-full object-contain opacity-40 grayscale" />
            : <div aria-hidden className="viewfinder absolute inset-3" />}
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 overflow-hidden px-4 pb-6 text-center text-sm text-foreground/80">
            {offline || state.status === 'error' ? (
              <>
                <VideoOff aria-hidden className="h-6 w-6 text-danger" />
                <p className="font-medium text-foreground">{offline ? 'Fora do ar' : 'Sem imagem'}</p>
                {!offline && state.status === 'error' && <p>{state.message}</p>}
                {!lastFrame && offline && lastSeenAt && <p>Vista {formatRelative(lastSeenAt)}</p>}
              </>
            ) : (
              <>
                <Spinner className="h-5 w-5" />
                <p role="status">Conectando…</p>
              </>
            )}
            {lastFrame && <p className="rounded bg-black/60 px-2 py-0.5">Imagem parada, das <time className="font-mono">{formatTime(new Date(lastFrame.at))}</time></p>}
            {state.status === 'error' && (
              <button type="button" onClick={() => setAttempt((n) => n + 1)} className="relative z-10 rounded px-2 py-1 font-medium text-foreground underline underline-offset-4">
                Tentar agora
              </button>
            )}
          </div>
        </>
      )}

      {onSelect && (
        <button type="button" onClick={onSelect} aria-label={selected ? `Voltar ${camera.name} ao tamanho normal` : `Ampliar ${camera.name}`} className="absolute inset-0 rounded-md focus-visible:ring-inset focus-visible:ring-offset-0" />
      )}
      {/* Contorno por cima do vídeo: vermelho só quando não há imagem */}
      <span aria-hidden className={cn('pointer-events-none absolute inset-0 rounded-md ring-1 ring-inset', !playing && (offline || state.status === 'error') ? 'ring-danger/70' : selected ? 'ring-primary' : 'ring-white/10')} />

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/85 to-transparent px-3 pb-2 pt-7 text-sm text-white">
        <StatusDot status={playing ? 'ONLINE' : offline ? 'OFFLINE' : 'UNKNOWN'} />
        <span className="truncate font-medium">{camera.name}</span>
        {playing && state.mode === 'hls' && <span className="ml-auto shrink-0 text-xs text-white/75">atraso de alguns segundos</span>}
      </div>

      <div className="absolute right-2 top-2 flex gap-1.5 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0">
        {onSelect && <Link href={`/cameras/${camera.id}`} aria-label={`Abrir ${camera.name}`} title="Abrir câmera" className={control}><SquareArrowOutUpRight aria-hidden className="h-4 w-4" /></Link>}
        <Link href={`/recordings?camera=${camera.id}`} aria-label={`Gravações de ${camera.name}`} title="Gravações" className={cn(control, onWall)}><History aria-hidden className="h-4 w-4" /></Link>
        {playing && (
          <>
            <button type="button" onClick={takePhoto} aria-label={`Salvar foto de ${camera.name}`} title="Salvar foto" className={cn(control, onWall)}><Photo aria-hidden className="h-4 w-4" /></button>
            <button type="button" onClick={() => toggleFullscreen(frameRef.current)} aria-label={`Tela cheia de ${camera.name}`} title="Tela cheia" className={control}><Maximize aria-hidden className="h-4 w-4" /></button>
          </>
        )}
      </div>
    </div>
  );
}
