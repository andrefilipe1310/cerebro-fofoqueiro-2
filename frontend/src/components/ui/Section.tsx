// @path frontend/src/components/ui/Section.tsx
// @owner frontend
// @responsibility Bloco de configuração: o que é à esquerda, os campos à direita
export function Section({ title, description, children }: { title: string; description?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-4 border-t py-8 first:border-t-0 first:pt-0 lg:grid-cols-[18rem_minmax(0,36rem)]">
      <div>
        <h2 className="font-display text-lg font-semibold">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      <div className="rounded-lg border bg-card p-5">{children}</div>
    </section>
  );
}
