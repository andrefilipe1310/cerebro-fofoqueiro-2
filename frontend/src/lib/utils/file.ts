// @path frontend/src/lib/utils/file.ts
// @owner frontend
// @responsibility Salvar arquivos e fotos do vídeo no computador de quem usa

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** "Portaria principal" às 14:05:09 vira "portaria-principal_2026-12-25_14-05-09.jpg". */
export function mediaFilename(cameraName: string, at: Date, extension: string) {
  const slug = cameraName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = [at.getFullYear(), pad(at.getMonth() + 1), pad(at.getDate())].join('-');
  const time = [pad(at.getHours()), pad(at.getMinutes()), pad(at.getSeconds())].join('-');
  return `${slug || 'camera'}_${date}_${time}.${extension}`;
}

/** Salva o quadro que está na tela, na resolução original do vídeo. */
export function saveFrame(video: HTMLVideoElement, cameraName: string, at: Date): boolean {
  if (!video.videoWidth) return false;
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d')?.drawImage(video, 0, 0);
  canvas.toBlob((blob) => blob && saveBlob(blob, mediaFilename(cameraName, at, 'jpg')), 'image/jpeg', 0.92);
  return true;
}

/** Reduz a imagem para caber na caixa e devolve como data URL, pronta para guardar junto da organização. */
export async function shrinkImage(file: File, maxWidth: number, maxHeight: number): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    // SVG sem tamanho próprio informa zero
    const [width, height] = [image.naturalWidth || maxWidth, image.naturalHeight || maxHeight];
    const scale = Math.min(1, maxWidth / width, maxHeight / height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/webp', 0.9);
  } finally {
    URL.revokeObjectURL(url);
  }
}
