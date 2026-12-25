'use client';
// @path frontend/src/components/features/cameras/CameraForm.tsx
// @owner frontend
// @responsibility Cadastro e edição de câmera, com teste de conexão antes de salvar
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { SelectField, SwitchField, TextField } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { camerasApi, locationsApi } from '@/lib/api/cameras';
import { apiErrorMessage } from '@/lib/api/client';
import { useLocations } from '@/lib/hooks/useCameras';
import { parseCoordinates } from '@/lib/utils/coordinates';
import { toast } from '@/stores/toast.store';
import type { Camera } from '@/types';
import { TestOutcome } from './TestOutcome';

const NEW_LOCATION = 'new';

export function CameraFormModal({ camera, open, onClose }: { camera: Camera | null; open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={camera ? `Editar ${camera.name}` : 'Adicionar câmera'}>
      <CameraForm camera={camera} onClose={onClose} />
    </Modal>
  );
}

function CameraForm({ camera, onClose }: { camera: Camera | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: locations = [] } = useLocations();
  const [name, setName] = useState(camera?.name ?? '');
  const [rtspUrl, setRtspUrl] = useState('');
  const [locationId, setLocationId] = useState(camera?.location_id ?? '');
  const [newLocation, setNewLocation] = useState('');
  const [coordinates, setCoordinates] = useState(camera?.lat != null && camera.lng != null ? `${camera.lat}, ${camera.lng}` : '');
  const [recording, setRecording] = useState(camera?.recording_enabled ?? true);

  const place = parseCoordinates(coordinates);
  const badCoordinates = coordinates.trim() !== '' && !place;

  const test = useMutation({ mutationFn: () => (rtspUrl.trim() || !camera ? camerasApi.testUrl(rtspUrl.trim()) : camerasApi.test(camera.id)) });

  const save = useMutation({
    mutationFn: async () => {
      let location = locationId || null;
      if (locationId === NEW_LOCATION) {
        location = (await locationsApi.create(newLocation.trim())).id;
        // Se salvar a câmera falhar, a próxima tentativa não pode criar o mesmo local outra vez
        await queryClient.invalidateQueries({ queryKey: ['locations'] });
        setLocationId(location);
      }
      const input = {
        name: name.trim(),
        ...(rtspUrl.trim() && { rtsp_url: rtspUrl.trim() }),
        location_id: location,
        lat: place?.lat ?? null,
        lng: place?.lng ?? null,
        recording_enabled: recording,
      };
      return camera ? camerasApi.update(camera.id, input) : camerasApi.create(input);
    },
    onSuccess: (saved) => {
      ['cameras', 'coverage'].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
      toast('success', camera ? `${saved.name} atualizada` : `${saved.name} adicionada. A imagem aparece em alguns segundos.`);
      onClose();
    },
  });

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!badCoordinates) save.mutate();
      }}
    >
      <TextField label="Nome" name="camera-name" autoComplete="off" required maxLength={255} value={name} onChange={(e) => setName(e.target.value)} placeholder="Portaria principal" />

      <div>
        <TextField
          label="Endereço RTSP"
          name="rtsp-url"
          autoComplete="off"
          spellCheck={false}
          inputMode="url"
          required={!camera}
          value={rtspUrl}
          onChange={(e) => {
            setRtspUrl(e.target.value);
            test.reset();
          }}
          placeholder={camera ? 'Manter o endereço atual' : 'rtsp://usuario:senha@192.168.0.20:554/stream1'}
          hint={camera ? 'O endereço atual fica guardado criptografado e não é exibido.' : 'O caminho depois do IP muda conforme o fabricante. Prefira a opção H.264 da câmera.'}
        />
        <Button variant="secondary" small className="mt-3" loading={test.isPending} disabled={!camera && !rtspUrl.trim()} onClick={() => test.mutate()}>
          Testar conexão
        </Button>
        <div aria-live="polite">
          {test.data && <TestOutcome result={test.data} />}
          {test.isError && <p className="mt-3 text-sm text-danger">{apiErrorMessage(test.error, 'Não foi possível testar agora.')}</p>}
        </div>
      </div>

      <SelectField label="Local" value={locationId} onChange={(e) => setLocationId(e.target.value)}>
        <option value="">Sem local</option>
        {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        <option value={NEW_LOCATION}>Criar um local…</option>
      </SelectField>
      {locationId === NEW_LOCATION && (
        <TextField label="Nome do novo local" name="location-name" autoComplete="off" required maxLength={255} value={newLocation} onChange={(e) => setNewLocation(e.target.value)} placeholder="Condomínio Jardim, Torre B" />
      )}

      <TextField
        label="Posição no mapa (opcional)"
        name="coordinates"
        autoComplete="off"
        spellCheck={false}
        value={coordinates}
        onChange={(e) => setCoordinates(e.target.value)}
        placeholder="-23.5631, -46.6541"
        error={badCoordinates ? 'Não reconheci as coordenadas. No Google Maps, clique com o botão direito no ponto e copie os números.' : null}
        hint="Coordenadas ou link do Google Maps."
      />

      <SwitchField label="Gravar" hint="Desligada, a câmera continua ao vivo, mas nada fica guardado." checked={recording} onChange={setRecording} />

      {save.isError && <p role="alert" className="text-sm text-danger">{apiErrorMessage(save.error, 'Não foi possível salvar a câmera.')}</p>}
      <div className="flex flex-col-reverse gap-2 border-t pt-5 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>Cancelar</Button>
        <Button type="submit" loading={save.isPending}>{camera ? 'Salvar alterações' : 'Adicionar câmera'}</Button>
      </div>
    </form>
  );
}
