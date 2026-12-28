// @path frontend/src/lib/utils/lastFrame.ts
// @owner frontend
// @responsibility Guarda a última imagem de cada câmera, para listas e para quando o vídeo cai
import { useSyncExternalStore } from 'react';

export interface Frame {
  url: string;
  at: number;
}

const WIDTH = 480;
const PREFIX = 'quadro:';
const frames = new Map<string, Frame | null>();
const listeners = new Set<() => void>();

export function rememberFrame(cameraId: string, video: HTMLVideoElement) {
  if (!video.videoWidth) return;
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = Math.round((WIDTH * video.videoHeight) / video.videoWidth);
  canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
  const frame = { url: canvas.toDataURL('image/webp', 0.6), at: Date.now() };
  frames.set(cameraId, frame);
  try {
    // Some ao fechar a aba ou sair da conta: imagem de câmera não deve ficar no computador
    sessionStorage.setItem(PREFIX + cameraId, JSON.stringify(frame));
  } catch {
    // Sem espaço no navegador, vale só até recarregar a página
  }
  listeners.forEach((listener) => listener());
}

function lastFrame(cameraId: string): Frame | null {
  if (!frames.has(cameraId)) {
    const saved = sessionStorage.getItem(PREFIX + cameraId);
    frames.set(cameraId, saved ? JSON.parse(saved) : null);
  }
  return frames.get(cameraId) ?? null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useLastFrame = (cameraId: string) => useSyncExternalStore(subscribe, () => lastFrame(cameraId), () => null);
