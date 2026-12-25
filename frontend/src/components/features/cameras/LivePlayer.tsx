'use client';
// @path frontend/src/components/features/cameras/LivePlayer.tsx
// @owner frontend
// @responsibility Vídeo ao vivo de uma câmera, com foto, tela cheia e reconexão
import Link from 'next/link';
import { Camera as Photo, History, Maximize, VideoOff } from 'lucide-react';
import { useRef, useState } from 'react';
import { Spinner } from '@/components/ui/Button';
import { useLiveStream } from '@/lib/hooks/useLiveStream';
import { cn } from '@/lib/utils/cn';
import { formatRelative } from '@/lib/utils/date';
import { saveFrame } from '@/lib/utils/file';
import { toast } from '@/stores/toast.store';
import type { Camera } from '@/types';
import { StatusDot } from './StatusBadge';

interface LivePlayerProps {
  camera: Camera;
  lastSeenAt?: string | null;
  /** Abre a câmera sozinha ao clicar no nome. */
  linked?: boolean;
  className?: string;
}

const control = 'flex h-9 w-9 items-center justify-center rounded-md bg-black/60 text-white hover:bg-black/85 focus-visible:ring-offset-0';

export function LivePlayer({ camera, lastSeenAt, linked, className }: LivePlayerProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [attempt, setAttempt] = useState(0);
  const offline = camera.status === 'OFFLINE';
  // Tenta mesmo com a câmera fora do ar: a situação demora até 30 s para mudar, e a imagem volta antes
  const state = useLiveStream(videoRef, camera.id, attempt);
  const playing = state.status === 'playing';

  const takePhoto = () => {
    if (!videoRef.current || !saveFrame(videoRef.current, camera.name, new Date())) toast('error', 'Ainda não há imagem para salvar.');
  };

  return (
    <div ref={frameRef} className={cn('group relative aspect-video overflow-hidden rounded-md border bg-black', offline && !playing && 'border-danger/60', className)}>
      <video
        ref={videoRef}
        muted
        autoPlay
        playsInline
        aria-label={`Vídeo ao vivo de ${camera.name}`}
        className={cn('h-full w-full object-contain', !playing && 'invisible')}
      />

      {!playing && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 overflow-hidden px-4 pb-8 text-center text-sm text-white/75">
          {offline ? (
            <>
              <VideoOff aria-hidden className="h-6 w-6 text-danger" />
              <p className="font-medium text-white">Fora do ar</p>
              {lastSeenAt && <p>Vista pela última vez {formatRelative(lastSeenAt)}</p>}
            </>
          ) : state.status === 'error' ? (
            <>
              <VideoOff aria-hidden className="h-6 w-6" />
              <p>{state.message}</p>
              <button type="button" onClick={() => setAttempt((n) => n + 1)} className="rounded px-2 py-1 font-medium text-white underline underline-offset-4">
                Tentar agora
              </button>
            </>
          ) : (
            <>
              <Spinner className="h-5 w-5" />
              <p role="status">Conectando…</p>
            </>
          )}
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/85 to-transparent px-3 pb-2 pt-6 text-sm text-white">
        <StatusDot status={playing ? 'ONLINE' : offline ? 'OFFLINE' : 'UNKNOWN'} />
        {linked
          ? <Link href={`/cameras/${camera.id}`} className="truncate font-medium underline-offset-4 hover:underline">{camera.name}</Link>
          : <span className="truncate font-medium">{camera.name}</span>}
        {playing && state.mode === 'hls' && <span className="ml-auto shrink-0 text-xs text-white/70">com atraso de alguns segundos</span>}
      </div>

      <div className="absolute right-2 top-2 flex gap-1.5 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0">
        <Link href={`/recordings?camera=${camera.id}`} aria-label={`Gravações de ${camera.name}`} title="Gravações" className={control}><History aria-hidden className="h-4 w-4" /></Link>
        {playing && (
          <>
            <button type="button" onClick={takePhoto} aria-label={`Salvar foto de ${camera.name}`} title="Salvar foto" className={control}><Photo aria-hidden className="h-4 w-4" /></button>
            <button type="button" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : frameRef.current?.requestFullscreen())} aria-label={`Tela cheia de ${camera.name}`} title="Tela cheia" className={control}><Maximize aria-hidden className="h-4 w-4" /></button>
          </>
        )}
      </div>
    </div>
  );
}
