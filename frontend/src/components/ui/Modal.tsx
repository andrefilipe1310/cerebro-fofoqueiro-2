'use client';
// @path frontend/src/components/ui/Modal.tsx
// @owner frontend
// @responsibility Janela sobre a tela e pergunta de confirmação
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useState } from 'react';
import { Button } from './Button';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
}

export function Modal({ open, onClose, title, description, children }: ModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 dark:bg-black/70" />
        <Dialog.Content
          {...(description ? {} : { 'aria-describedby': undefined })}
          className="fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-xl border bg-card p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl"
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <Dialog.Title className="break-words font-display text-lg font-semibold">{title}</Dialog.Title>
              {description && <Dialog.Description className="mt-1.5 text-sm text-muted-foreground">{description}</Dialog.Description>}
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" icon small aria-label="Fechar" className="-mr-2 -mt-1"><X aria-hidden className="h-4 w-4" /></Button>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface ConfirmProps extends Omit<ModalProps, 'children'> {
  action: string;
  onConfirm: () => Promise<unknown>;
}

/** O botão repete a ação ("Excluir câmera") para ninguém confirmar no automático. */
export function ConfirmModal({ action, onConfirm, onClose, ...props }: ConfirmProps) {
  const [loading, setLoading] = useState(false);
  const confirm = async () => {
    setLoading(true);
    try {
      await onConfirm();
      onClose();
    } catch {
      // Quem chamou já avisou do erro; a janela fica aberta para tentar de novo
    } finally {
      setLoading(false);
    }
  };
  return (
    <Modal onClose={onClose} {...props}>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>Cancelar</Button>
        <Button variant="danger" loading={loading} onClick={confirm}>{action}</Button>
      </div>
    </Modal>
  );
}
