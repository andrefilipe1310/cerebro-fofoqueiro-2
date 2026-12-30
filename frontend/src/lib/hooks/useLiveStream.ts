// @path frontend/src/lib/hooks/useLiveStream.ts
// @owner frontend
// @responsibility Liga um <video> à câmera: WebRTC primeiro, HLS se não der, e reconexão automática
// @see docs/MEDIA_PIPELINE.md#latencia-webrtc
import { RefObject, useEffect, useState } from 'react';
import type Hls from 'hls.js';
import { camerasApi } from '@/lib/api/cameras';
import { apiErrorMessage } from '@/lib/api/client';

export type LiveState =
  | { status: 'connecting' }
  | { status: 'playing'; mode: 'webrtc' | 'hls' }
  | { status: 'error'; message: string };

const FIRST_FRAME_TIMEOUT = 8_000;
const FROZEN_AFTER = 8_000;
/** Curto e fixo: quando a câmera volta, a imagem não pode ficar esperando a próxima tentativa. */
const RETRY_DELAY = 3_000;
/** Entre tentativas o endereço é reaproveitado: 16 câmeras fora do ar passariam do limite de pedidos do nginx. */
const REUSE_URL = 60_000;
/** Bem antes das 12 horas do token, para sempre haver um endereço válido se o backend parar. */
const RENEW_URL = 60 * 60 * 1_000;

class StreamError extends Error {}
/** A câmera não está transmitindo: trocar de protocolo não adianta. */
class NoStreamError extends StreamError {}

const NO_VIDEO = 'A câmera não está enviando vídeo.';
const NO_SERVER = 'O servidor de vídeo não respondeu.';
const BAD_CODEC = 'Este navegador não reproduz o formato da câmera. Configure-a para H.264.';

type Cleanup = () => void;

/** Espera a imagem aparecer: conectar sem receber quadros também é falha. */
function firstFrame(video: HTMLVideoElement, signal: AbortSignal, timeout: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = (finish: () => void) => {
      clearTimeout(timer);
      video.removeEventListener('timeupdate', onTime);
      signal.removeEventListener('abort', onAbort);
      finish();
    };
    const onTime = () => video.videoWidth > 0 && video.currentTime > 0 && done(resolve);
    const onAbort = () => done(() => reject(new DOMException('', 'AbortError')));
    const timer = setTimeout(() => done(() => reject(new StreamError(NO_VIDEO))), timeout);
    video.addEventListener('timeupdate', onTime);
    signal.addEventListener('abort', onAbort);
  });
}

async function playWebRtc(video: HTMLVideoElement, url: string, signal: AbortSignal, cleanups: Cleanup[]) {
  const peer = new RTCPeerConnection();
  cleanups.push(() => {
    peer.close();
    video.srcObject = null;
  });
  peer.addTransceiver('video', { direction: 'recvonly' });
  peer.ontrack = ({ streams, track }) => {
    video.srcObject = streams[0] ?? new MediaStream([track]);
    video.play().catch(() => {});
  };
  await peer.setLocalDescription(await peer.createOffer());
  if (peer.iceGatheringState !== 'complete') {
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 1_000);
      peer.onicegatheringstatechange = () => {
        if (peer.iceGatheringState === 'complete') {
          clearTimeout(timer);
          resolve();
        }
      };
    });
  }
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/sdp' },
    body: peer.localDescription?.sdp,
    signal,
  });
  if (response.status === 404) throw new NoStreamError(NO_VIDEO);
  if (!response.ok) throw new StreamError(NO_VIDEO);
  await peer.setRemoteDescription({ type: 'answer', sdp: await response.text() });
  await firstFrame(video, signal, FIRST_FRAME_TIMEOUT);
}

async function playHls(video: HTMLVideoElement, url: string, signal: AbortSignal, cleanups: Cleanup[]) {
  const { default: HlsPlayer } = await import('hls.js');
  if (signal.aborted) return;
  if (!HlsPlayer.isSupported()) {
    if (!video.canPlayType('application/vnd.apple.mpegurl')) throw new StreamError(BAD_CODEC);
    cleanups.push(() => {
      video.removeAttribute('src');
      video.load();
    });
    video.src = url;
    video.play().catch(() => {});
    return firstFrame(video, signal, FIRST_FRAME_TIMEOUT * 2);
  }
  const hls: Hls = new HlsPlayer({ liveSyncDurationCount: 2, manifestLoadingMaxRetry: 2, manifestLoadingRetryDelay: 1_000 });
  cleanups.push(() => hls.destroy());
  const failure = new Promise<never>((_, reject) => {
    hls.on(HlsPlayer.Events.ERROR, (_event, data) => {
      if (!data.fatal) return;
      const codec = data.details === 'manifestIncompatibleCodecsError' || data.details === 'bufferAddCodecError';
      reject(new StreamError(codec ? BAD_CODEC : data.response?.code ? NO_VIDEO : NO_SERVER));
    });
  });
  hls.loadSource(url);
  hls.attachMedia(video);
  video.play().catch(() => {});
  // Depois do primeiro quadro, um erro fatal congela a imagem e a vigia abaixo reconecta
  failure.catch(() => {});
  await Promise.race([firstFrame(video, signal, FIRST_FRAME_TIMEOUT * 2), failure]);
}

/** No WebRTC o currentTime continua andando sem imagem nova; só a contagem de quadros mostra que ela parou. */
const framesShown = (video: HTMLVideoElement) => video.getVideoPlaybackQuality().totalVideoFrames;

/** Resolve quando a imagem para de andar. Aba em segundo plano não conta: o navegador congela o vídeo de propósito. */
function frozen(video: HTMLVideoElement, cleanups: Cleanup[]): Promise<void> {
  return new Promise((resolve) => {
    let frames = framesShown(video);
    let since = Date.now();
    const timer = setInterval(() => {
      if (framesShown(video) !== frames || document.hidden) {
        frames = framesShown(video);
        since = Date.now();
      } else if (Date.now() - since > FROZEN_AFTER) {
        resolve();
      }
    }, 2_000);
    cleanups.push(() => clearInterval(timer));
  });
}

/** @param attempt muda quando a pessoa pede para tentar de novo agora */
export function useLiveStream(videoRef: RefObject<HTMLVideoElement | null>, cameraId: string, attempt = 0): LiveState {
  const [state, setState] = useState<LiveState>({ status: 'connecting' });

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const abort = new AbortController();
    const { signal } = abort;
    let cleanups: Cleanup[] = [];
    const stop = () => {
      cleanups.forEach((cleanup) => cleanup());
      cleanups = [];
    };

    const run = async () => {
      let webRtcWorks = true;
      let urls: Awaited<ReturnType<typeof camerasApi.streamUrls>> | undefined;
      let urlsAt = 0;
      while (!signal.aborted) {
        setState((previous) => (previous.status === 'error' ? previous : { status: 'connecting' }));
        try {
          if (!urls || Date.now() - urlsAt > REUSE_URL) {
            urls = await camerasApi.streamUrls(cameraId);
            urlsAt = Date.now();
          }
          let mode: 'webrtc' | 'hls' = 'webrtc';
          try {
            if (!webRtcWorks) throw new StreamError();
            await playWebRtc(video, urls.webrtc_url, signal, cleanups);
          } catch (error) {
            if (signal.aborted || error instanceof NoStreamError) throw error;
            stop();
            mode = 'hls';
            await playHls(video, urls.hls_url, signal, cleanups);
            // O HLS funcionou onde o WebRTC falhou: na próxima reconexão, vai direto
            webRtcWorks = false;
          }
          if (signal.aborted) return;
          setState({ status: 'playing', mode });
          await frozen(video, cleanups);
        } catch (error) {
          if (signal.aborted) return;
          setState({ status: 'error', message: error instanceof StreamError ? error.message : apiErrorMessage(error, NO_SERVER) });
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
        }
        stop();
      }
    };

    setState({ status: 'connecting' });
    run();
    // Baixados agora, enquanto o servidor responde: depois pode não dar
    import('hls.js').catch(() => {});
    const renewal = setInterval(() => camerasApi.streamUrls(cameraId).catch(() => {}), RENEW_URL);
    return () => {
      clearInterval(renewal);
      abort.abort();
      stop();
    };
  }, [videoRef, cameraId, attempt]);

  return state;
}
