'use client';
// @path frontend/src/components/features/cameras/CameraActions.tsx
// @owner frontend
// @responsibility Menu de uma câmera: testar, editar e excluir
import * as Menu from '@radix-ui/react-dropdown-menu';
import { MoreVertical, Pencil, Signal, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, Spinner } from '@/components/ui/Button';
import { ConfirmModal, Modal } from '@/components/ui/Modal';
import { camerasApi } from '@/lib/api/cameras';
import { apiErrorMessage } from '@/lib/api/client';
import { toast } from '@/stores/toast.store';
import { usePermissions } from '@/stores/auth.store';
import type { Camera } from '@/types';
import { CameraFormModal } from './CameraForm';
import { TestOutcome } from './TestOutcome';

const item = 'flex h-10 cursor-pointer select-none items-center gap-3 rounded px-3 text-sm outline-none data-[highlighted]:bg-raised';

export function CameraActions({ camera, onDeleted }: { camera: Camera; onDeleted?: () => void }) {
  const queryClient = useQueryClient();
  const { isAdmin, canOperate } = usePermissions();
  const [open, setOpen] = useState<'edit' | 'test' | 'delete' | null>(null);
  const test = useMutation({ mutationFn: () => camerasApi.test(camera.id) });
  const close = () => setOpen(null);

  if (!canOperate) return null;

  const remove = async () => {
    try {
      await camerasApi.remove(camera.id);
    } catch (error) {
      toast('error', apiErrorMessage(error, 'Não foi possível excluir a câmera.'));
      throw error;
    }
    queryClient.invalidateQueries({ queryKey: ['cameras'] });
    toast('success', `${camera.name} excluída`);
    onDeleted?.();
  };

  return (
    <>
      <Menu.Root>
        <Menu.Trigger asChild>
          <Button variant="ghost" icon aria-label={`Ações de ${camera.name}`}><MoreVertical aria-hidden className="h-4 w-4" /></Button>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content align="end" sideOffset={4} className="z-30 min-w-48 focus-visible:ring-0 rounded-lg border bg-card p-1 shadow-lg shadow-black/15 dark:shadow-black/40">
            <Menu.Item className={item} onSelect={() => setOpen('edit')}><Pencil aria-hidden className="h-4 w-4" /> Editar</Menu.Item>
            <Menu.Item className={item} onSelect={() => { setOpen('test'); test.mutate(); }}><Signal aria-hidden className="h-4 w-4" /> Testar conexão</Menu.Item>
            {isAdmin && <Menu.Item className={`${item} text-danger`} onSelect={() => setOpen('delete')}><Trash2 aria-hidden className="h-4 w-4" /> Excluir</Menu.Item>}
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>

      <CameraFormModal camera={camera} open={open === 'edit'} onClose={close} />
      <Modal open={open === 'test'} onClose={close} title={`Conexão com ${camera.name}`}>
        <div aria-live="polite">
          {test.isPending && <p className="flex items-center gap-3 text-sm"><Spinner /> Falando com a câmera…</p>}
          {test.data && <TestOutcome result={test.data} />}
          {test.isError && <p className="text-sm text-danger">{apiErrorMessage(test.error, 'Não foi possível testar agora.')}</p>}
        </div>
      </Modal>
      <ConfirmModal
        open={open === 'delete'}
        onClose={close}
        title={`Excluir ${camera.name}?`}
        description="O vídeo ao vivo para na hora e as gravações dela deixam de aparecer. Os arquivos são apagados do servidor em até um dia. Não dá para desfazer."
        action="Excluir câmera"
        onConfirm={remove}
      />
    </>
  );
}
