// @path frontend/src/lib/api/lastKnown.ts
// @owner frontend
// @responsibility Guarda a última resposta boa do que mantém as câmeras na tela e a devolve quando o servidor não responde
// @see docs/ARCHITECTURE.md#adr-015
import axios from 'axios';
import { useServerStore } from '@/stores/server.store';

const PREFIX = 'last:';
/** Quanto esperar pelo servidor quando já há uma cópia para mostrar. */
const PATIENCE = 2_000;

/** Servidor parado ou com defeito. Um 401 ou 404 é resposta de verdade e não pode ser escondido. */
export function isOutage(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status;
  return !status || status >= 500 || status === 429;
}

export async function lastKnown<T>(key: string, load: () => Promise<T>): Promise<T> {
  const saved = sessionStorage.getItem(PREFIX + key);
  const fresh = load().then(
    (value) => {
      useServerStore.setState({ apiOnline: true });
      save(key, value);
      return value;
    },
    (error) => {
      if (!isOutage(error)) throw error;
      useServerStore.setState({ apiOnline: false });
      if (saved === null) throw error;
      return JSON.parse(saved) as T;
    }
  );
  if (saved === null) return fresh;
  // Com o banco parado, cada pedido demora 5 s para falhar. A resposta atrasada ainda atualiza a cópia guardada
  return Promise.race([fresh, new Promise<T>((resolve) => setTimeout(() => resolve(JSON.parse(saved)), PATIENCE))]);
}

/** No sessionStorage, que é apagado ao sair e ao fechar a aba, junto com a sessão. */
function save(key: string, value: unknown) {
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Sem espaço no navegador: só perde a reserva
  }
}
