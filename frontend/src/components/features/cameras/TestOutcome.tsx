// @path frontend/src/components/features/cameras/TestOutcome.tsx
// @owner frontend
// @responsibility Resultado do teste de conexão com a câmera
import { CheckCircle2, XCircle } from 'lucide-react';
import type { ConnectionTest } from '@/types';

export function TestOutcome({ result }: { result: ConnectionTest }) {
  return (
    <p className="mt-3 flex items-start gap-2 text-sm">
      {result.reachable
        ? <CheckCircle2 aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-success" />
        : <XCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-danger" />}
      <span className="min-w-0 break-words">
        {result.reachable ? 'A câmera respondeu e está enviando vídeo.' : result.error}
        {result.warning && ` ${result.warning}.`}
      </span>
    </p>
  );
}
