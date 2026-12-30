// @path frontend/src/lib/hooks/usePlayback.ts
// @owner frontend
// @responsibility Toca a gravação a partir de um horário e emenda os trechos em sequência
// @see docs/MEDIA_PIPELINE.md#gravacao-continua
import { RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { apiErrorMessage } from '@/lib/api/client';
import { recordingsApi } from '@/lib/api/recordings';
import type { Segment } from '@/types';

const CHUNK_SECONDS = 600;
/** Pedir um resto de gravação menor que isto volta vazio. */
const MIN_CHUNK_SECONDS = 1;

const NO_SERVER = 'O servidor de gravações não respondeu.';

export type PlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'error';

export function segmentAt(segments: Segment[], time: number) {
  return segments.find((s) => Date.parse(s.end) - time > MIN_CHUNK_SECONDS * 1000);
}

/** O <video> dá o mesmo erro para formato desconhecido, arquivo apagado e servidor fora do ar. */
async function whyItFailed(url: string): Promise<string> {
  const abort = new AbortController();
  try {
    const response = await fetch(url, { signal: abort.signal });
    return response.ok
      ? 'Este navegador não reproduz o formato da gravação. Configure a câmera para H.264.'
      : 'Este trecho não está mais no servidor. Escolha outro horário.';
  } catch {
    return NO_SERVER;
  } finally {
    abort.abort();
  }
}

export function usePlayback(videoRef: RefObject<HTMLVideoElement | null>, cameraId: string | undefined, segments: Segment[]) {
  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [message, setMessage] = useState('');
  const [position, setPosition] = useState<number | null>(null);
  const [rate, setRateState] = useState(1);

  // Lidos pelos eventos do <video>, que não podem esperar uma nova renderização
  const chunkStart = useRef(0);
  const request = useRef(0);
  const latest = useRef({ segments, rate });
  latest.current = { segments, rate };

  const seek = useCallback(
    async (time: number) => {
      const video = videoRef.current;
      if (!video || !cameraId) return;
      const current = ++request.current;
      const segment = segmentAt(latest.current.segments, time);
      video.pause();
      if (!segment) {
        setStatus('ended');
        return;
      }
      // Horário sem gravação leva ao começo do próximo trecho
      const start = Math.max(time, Date.parse(segment.start));
      const seconds = Math.min(CHUNK_SECONDS, Math.ceil((Date.parse(segment.end) - start) / 1000));
      setPosition(start);
      setStatus('loading');
      let url = '';
      try {
        url = await recordingsApi.playUrl(cameraId, new Date(start), seconds);
        if (current !== request.current) return;
        chunkStart.current = start;
        video.src = url;
        video.defaultPlaybackRate = latest.current.rate;
        await video.play();
      } catch (error) {
        if (current !== request.current || (error instanceof DOMException && error.name === 'AbortError')) return;
        const reason = error instanceof DOMException ? await whyItFailed(url) : apiErrorMessage(error, NO_SERVER);
        if (current !== request.current) return;
        setMessage(reason);
        setStatus('error');
      }
    },
    [videoRef, cameraId]
  );

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const now = () => chunkStart.current + video.currentTime * 1000;
    const listeners: [keyof HTMLVideoElementEventMap, () => void][] = [
      ['timeupdate', () => video.currentTime > 0 && setPosition(now())],
      ['playing', () => setStatus('playing')],
      ['waiting', () => setStatus('loading')],
      ['pause', () => setStatus((s) => (s === 'playing' ? 'paused' : s))],
      ['ended', () => seek(now())],
    ];
    listeners.forEach(([event, listener]) => video.addEventListener(event, listener));
    return () => listeners.forEach(([event, listener]) => video.removeEventListener(event, listener));
  }, [videoRef, seek]);

  /** Outra câmera ou outro dia: o que estava tocando não vale mais. */
  const reset = useCallback(() => {
    request.current++;
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    setPosition(null);
    setStatus('idle');
  }, [videoRef]);

  const setRate = (next: number) => {
    setRateState(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
  };

  const toggle = () => {
    const video = videoRef.current;
    if (!video) return;
    if (status === 'playing') video.pause();
    else if (status === 'paused') video.play();
    else if (position != null) seek(position);
  };

  return { status, message, position, rate, seek, reset, setRate, toggle };
}
