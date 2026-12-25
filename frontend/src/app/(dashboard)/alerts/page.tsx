'use client';
// @path frontend/src/app/(dashboard)/alerts/page.tsx
// @owner frontend
// @responsibility Lista de alertas, com filtro por situação
import { AlertRow } from '@/components/features/alerts/AlertRow';
import { Button } from '@/components/ui/Button';
import { EmptyState, LoadError, PageHeader, Segmented, Skeleton } from '@/components/ui/Page';
import { Pagination } from '@/components/ui/Pagination';
import { useAcknowledge, useAlerts } from '@/lib/hooks/useAlerts';
import { useQueryParams } from '@/lib/hooks/useQueryParams';
import { usePermissions } from '@/stores/auth.store';
import type { AlertStatus } from '@/types';

const FILTERS = [
  { value: 'TRIGGERED', label: 'Pendentes' },
  { value: 'ACKNOWLEDGED', label: 'Reconhecidos' },
  { value: 'RESOLVED', label: 'Resolvidos' },
  { value: 'ALL', label: 'Todos' },
] as const;

export default function AlertsPage() {
  const [params, setParams] = useQueryParams();
  const filter = FILTERS.find((f) => f.value === params.get('status'))?.value ?? 'TRIGGERED';
  const page = Number(params.get('page') ?? 0);
  const { data, isError, refetch } = useAlerts(filter === 'ALL' ? undefined : (filter as AlertStatus), page);
  const { all } = useAcknowledge();
  const { canOperate } = usePermissions();

  return (
    <>
      <PageHeader title="Alertas" description="Quando uma câmera volta ao ar, o alerta dela se resolve sozinho.">
        {filter === 'TRIGGERED' && canOperate && !!data?.totalElements && (
          <Button variant="secondary" loading={all.isPending} onClick={() => all.mutate()}>Reconhecer todos</Button>
        )}
        <Segmented label="Situação" options={[...FILTERS]} value={filter} onChange={(status) => setParams({ status, page: null })} />
      </PageHeader>

      {isError ? <LoadError what="os alertas" onRetry={refetch} />
        : !data ? <Skeleton />
        : !data.content.length ? (
          <EmptyState title={filter === 'TRIGGERED' ? 'Nada pendente' : 'Nenhum alerta aqui'}>
            {filter === 'TRIGGERED' ? 'Se uma câmera sair do ar, o aviso aparece nesta tela na hora e vai por e-mail aos administradores se ela não voltar em 2 minutos.' : undefined}
          </EmptyState>
        ) : (
          <>
            <ul className="divide-y rounded-lg border bg-card">{data.content.map((alert) => <AlertRow key={alert.id} alert={alert} />)}</ul>
            <Pagination page={page} pages={data.totalPages} total={data.totalElements} onChange={(p) => setParams({ page: p ? String(p) : null })} />
          </>
        )}
    </>
  );
}
