// @path frontend/src/app/not-found.tsx
// @owner frontend
// @responsibility Página inexistente, com caminho de volta
import { ButtonLink } from '@/components/ui/Button';

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="font-display text-2xl font-semibold">Esta página não existe</h1>
      <p className="text-muted-foreground">O endereço pode ter mudado ou estar incompleto.</p>
      <ButtonLink href="/overview">Ir para a visão geral</ButtonLink>
    </main>
  );
}
