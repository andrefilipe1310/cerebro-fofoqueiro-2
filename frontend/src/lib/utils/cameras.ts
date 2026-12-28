// @path frontend/src/lib/utils/cameras.ts
// @owner frontend
// @responsibility Ordenar, agrupar e buscar câmeras
import type { Camera } from '@/types';

export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true });

const simplify = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Busca sem diferenciar maiúsculas nem acentos. */
export const matches = (search: string, ...texts: string[]) => simplify(texts.join(' ')).includes(simplify(search.trim()));

export interface Place {
  id: string;
  name: string;
  cameras: Camera[];
}

/** Um grupo por local, em ordem alfabética, com as câmeras sem local no fim. */
export function groupByPlace(cameras: Camera[], places: Map<string, string>): Place[] {
  const groups = new Map<string, Place>();
  [...cameras].sort(byName).forEach((camera) => {
    const name = places.get(camera.location_id ?? '');
    const id = name ? camera.location_id! : '';
    if (!groups.has(id)) groups.set(id, { id, name: name ?? 'Sem local', cameras: [] });
    groups.get(id)!.cameras.push(camera);
  });
  return Array.from(groups.values()).sort((a, b) => Number(!a.id) - Number(!b.id) || byName(a, b));
}
