'use client';
// @path frontend/src/components/features/cameras/Thumb.tsx
// @owner frontend
// @responsibility Miniatura com a última imagem vista de uma câmera nesta sessão
import { Video, VideoOff } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { useLastFrame } from '@/lib/utils/lastFrame';
import type { Camera } from '@/types';

export function Thumb({ camera, className }: { camera: Pick<Camera, 'id' | 'status'>; className?: string }) {
  const frame = useLastFrame(camera.id);
  const offline = camera.status === 'OFFLINE';
  const Icon = offline ? VideoOff : Video;
  return (
    <span aria-hidden className={cn('dark flex aspect-video shrink-0 items-center justify-center overflow-hidden rounded bg-stage text-muted-foreground', className)}>
      {frame
        // eslint-disable-next-line @next/next/no-img-element -- imagem gerada no próprio navegador
        ? <img src={frame.url} alt="" className={cn('h-full w-full object-cover', offline && 'opacity-50 grayscale')} />
        : <Icon className={cn('h-4 w-4', offline && 'text-danger')} />}
    </span>
  );
}
