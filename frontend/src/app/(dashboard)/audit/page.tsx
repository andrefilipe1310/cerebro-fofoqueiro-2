'use client';
// @path frontend/src/app/(dashboard)/audit/page.tsx
// @owner frontend
// @responsibility Quem fez o quê e quando, com filtros e exportação
// @see docs/SECURITY_LGPD.md
import { Download } from 'lucide-react';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import { EmptyState, LoadError, PageHeader, Skeleton } from '@/components/ui/Page';
import { Pagination } from '@/components/ui/Pagination';
import { auditApi, teamApi, type AuditFilter } from '@/lib/api/orgs';
import { useQueryParams } from '@/lib/hooks/useQueryParams';
import { dayBounds, formatDateTime, toDateInput } from '@/lib/utils/date';
import { saveBlob } from '@/lib/utils/file';
import { ACTIONS } from '@/lib/utils/labels';
import { toast } from '@/stores/toast.store';
import type { AuditEntry } from '@/types';

const PAGE_SIZE = 50;
const EXPORT_PAGE_SIZE = 1000;
const EXPORT_LIMIT = 20_000;

/** Aspas protegem o separador; o apóstrofo impede que a planilha execute um nome que comece com "=". */
const cell = (value: string | null) => `"${(value ?? '').replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;

const describe = (entry: AuditEntry) => [formatDateTime(entry.occurred_at), entry.user_email ?? 'Sistema', ACTIONS[entry.action] ?? entry.action, entry.resource_name === entry.user_email ? null : entry.resource_name, entry.ip_address];

export default function AuditPage() {
  const [params, setParams] = useQueryParams();
  const page = Number(params.get('page') ?? 0);
  const [from, to] = [params.get('from'), params.get('to')];
  const filter: AuditFilter = {
    action: params.get('action') ?? undefined,
    userId: params.get('person') ?? undefined,
    from: from ? dayBounds(from)[0].toISOString() : undefined,
    to: to ? dayBounds(to)[1].toISOString() : undefined,
  };
  const { data, isError, refetch } = useQuery({
    queryKey: ['audit', filter, page],
    queryFn: () => auditApi.search(filter, page, PAGE_SIZE),
    placeholderData: keepPreviousData,
  });
  const { data: team } = useQuery({ queryKey: ['team'], queryFn: teamApi.list });
  const change = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setParams({ [key]: e.target.value || null, page: null });

  const exportCsv = useMutation({
    mutationFn: async () => {
      const rows = [['Quando', 'Quem', 'Ação', 'Onde', 'IP']] as (string | null)[][];
      for (let i = 0, last = false; !last && i * EXPORT_PAGE_SIZE < EXPORT_LIMIT; i++) {
        const result = await auditApi.search(filter, i, EXPORT_PAGE_SIZE);
        rows.push(...result.content.map(describe));
        last = i + 1 >= result.totalPages;
      }
      // O BOM faz o Excel ler os acentos; ponto e vírgula é o separador do Excel em português
      saveBlob(new Blob(['\uFEFF' + rows.map((row) => row.map(cell).join(';')).join('\r\n')], { type: 'text/csv' }), `auditoria_${toDateInput(new Date())}.csv`);
      return rows.length - 1;
    },
    onSuccess: (count) => toast('success', count >= EXPORT_LIMIT ? `Exportados os ${count} mais recentes. Filtre por período para o resto.` : `${count} registros exportados`),
    onError: () => toast('error', 'Não foi possível exportar.'),
  });

  return (
    <>
      <PageHeader title="Auditoria" description="Quem entrou, assistiu, baixou ou mudou alguma coisa.">
        <Button variant="secondary" loading={exportCsv.isPending} disabled={!data?.totalElements} onClick={() => exportCsv.mutate()}><Download aria-hidden className="h-4 w-4" /> Exportar CSV</Button>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <SelectField label="Ação" value={params.get('action') ?? ''} onChange={change('action')}>
          <option value="">Todas</option>
          {Object.entries(ACTIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </SelectField>
        <SelectField label="Pessoa" value={params.get('person') ?? ''} onChange={change('person')}>
          <option value="">Todas</option>
          {team?.map((user) => <option key={user.id} value={user.id}>{user.email}</option>)}
        </SelectField>
        <TextField label="De" type="date" max={to ?? toDateInput(new Date())} value={from ?? ''} onChange={change('from')} />
        <TextField label="Até" type="date" min={from ?? undefined} max={toDateInput(new Date())} value={to ?? ''} onChange={change('to')} />
      </div>

      {isError && !data ? <LoadError what="a auditoria" onRetry={refetch} />
        : !data ? <Skeleton />
        : !data.content.length ? (
          <EmptyState title="Nenhum registro com estes filtros" action={<Button variant="secondary" onClick={() => setParams({ action: null, person: null, from: null, to: null, page: null })}>Limpar filtros</Button>} />
        ) : (
          <>
            <div className="rounded-lg border bg-card text-sm">
              <div aria-hidden className="hidden gap-x-6 border-b px-4 py-2 text-muted-foreground md:grid md:grid-cols-[11rem_1fr_1.4fr_8rem]"><span>Quando</span><span>Quem</span><span>O que fez</span><span>Endereço IP</span></div>
            <ul className="divide-y">
              {data.content.map((entry) => {
                const [when, who, what, where, ip] = describe(entry);
                return (
                  <li key={entry.id} className="grid gap-x-6 gap-y-1 px-4 py-3 md:grid-cols-[11rem_1fr_1.4fr_8rem]">
                    <time dateTime={entry.occurred_at} className="font-mono text-muted-foreground">{when}</time>
                    <span className="truncate" title={who ?? undefined}>{who}</span>
                    <span className="min-w-0 break-words">{what}{where && <span className="text-muted-foreground">: {where}</span>}</span>
                    <span className="hidden truncate font-mono text-muted-foreground md:block" title={ip ?? undefined}>{ip}</span>
                  </li>
                );
              })}
            </ul>
            </div>
            <Pagination page={page} pages={data.totalPages} total={data.totalElements} onChange={(p) => setParams({ page: p ? String(p) : null })} />
          </>
        )}
    </>
  );
}
