// @path frontend/src/components/ui/Pagination.tsx
// @owner frontend
// @responsibility Navegação entre páginas de uma lista
import { Button } from './Button';

export function Pagination({ page, pages, total, onChange }: { page: number; pages: number; total: number; onChange: (page: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Páginas" className="mt-4 flex items-center justify-between gap-4 text-sm text-muted-foreground">
      <span className="tabular-nums">Página {page + 1} de {pages}, {total} no total</span>
      <span className="flex gap-2">
        <Button variant="secondary" small disabled={page === 0} onClick={() => onChange(page - 1)}>Anterior</Button>
        <Button variant="secondary" small disabled={page >= pages - 1} onClick={() => onChange(page + 1)}>Próxima</Button>
      </span>
    </nav>
  );
}
