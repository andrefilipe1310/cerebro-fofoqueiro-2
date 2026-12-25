'use client';
// @path frontend/src/components/features/timeline/ClipModal.tsx
// @owner frontend
// @responsibility Baixar um trecho da gravação em MP4
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { SelectField } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { recordingsApi } from '@/lib/api/recordings';
import { segmentAt } from '@/lib/hooks/usePlayback';
import { formatDuration, formatTime } from '@/lib/utils/date';
import { mediaFilename, saveBlob } from '@/lib/utils/file';
import { toast } from '@/stores/toast.store';
import type { Camera, Segment } from '@/types';

const LENGTHS = [30, 60, 300, 900, 1800];

export function ClipModal({ camera, start, segments, onClose }: { camera: Camera; start: number; segments: Segment[]; onClose: () => void }) {
  const [length, setLength] = useState(60);
  const segment = segmentAt(segments, start);
  const available = segment ? Math.floor((Date.parse(segment.end) - start) / 1000) : 0;
  const seconds = Math.min(length, available);

  const download = useMutation({
    mutationFn: async () => {
      const response = await fetch(await recordingsApi.clipUrl(camera.id, new Date(start), seconds));
      if (!response.ok) throw new Error();
      saveBlob(await response.blob(), mediaFilename(camera.name, new Date(start), 'mp4'));
    },
    onSuccess: () => {
      toast('success', 'Trecho baixado');
      onClose();
    },
  });

  return (
    <Modal open onClose={onClose} title="Baixar trecho" description={`${camera.name}, a partir de ${formatTime(new Date(start))}. O download fica registrado na auditoria.`}>
      <SelectField label="Duração" value={length} onChange={(e) => setLength(Number(e.target.value))}
        hint={seconds < length ? `A gravação para antes: o arquivo terá ${formatDuration(seconds)}.` : undefined}>
        {LENGTHS.map((l) => <option key={l} value={l}>{formatDuration(l)}</option>)}
      </SelectField>
      {download.isError && <p role="alert" className="mt-3 text-sm text-danger">Não foi possível baixar. O trecho pode ter passado do prazo de guarda.</p>}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancelar</Button>
        <Button loading={download.isPending} disabled={seconds < 1} onClick={() => download.mutate()}>{download.isPending ? 'Baixando…' : 'Baixar MP4'}</Button>
      </div>
    </Modal>
  );
}
