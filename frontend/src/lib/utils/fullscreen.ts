// @path frontend/src/lib/utils/fullscreen.ts
// @owner frontend
// @responsibility Entra e sai da tela cheia, inclusive no iPhone
/** O iPhone só abre em tela cheia o próprio <video>, nunca um bloco da página. */
export function toggleFullscreen(element: HTMLElement | null) {
  if (document.fullscreenElement) return void document.exitFullscreen();
  if (element?.requestFullscreen) return void element.requestFullscreen();
  (element?.querySelector('video') as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null)?.webkitEnterFullscreen?.();
}
