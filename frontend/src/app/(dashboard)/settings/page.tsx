'use client';
// @path frontend/src/app/(dashboard)/settings/page.tsx
// @owner frontend
// @responsibility Conta de quem usa e, para administradores, marca e plano da organização
import { useQuery } from '@tanstack/react-query';
import { AccountSettings } from '@/components/features/settings/AccountSettings';
import { BrandSettings } from '@/components/features/settings/BrandSettings';
import { Section } from '@/components/ui/Section';
import { PageHeader, Segmented } from '@/components/ui/Page';
import { teamApi } from '@/lib/api/orgs';
import { useCameras } from '@/lib/hooks/useCameras';
import { useQueryParams } from '@/lib/hooks/useQueryParams';
import { PLANS } from '@/lib/utils/labels';
import { useAuthStore, usePermissions } from '@/stores/auth.store';
import type { Org } from '@/types';

const TABS = [
  { value: 'account', label: 'Minha conta' },
  { value: 'brand', label: 'Organização' },
  { value: 'plan', label: 'Plano' },
] as const;

export default function SettingsPage() {
  const [params, setParams] = useQueryParams();
  const { isAdmin } = usePermissions();
  const { user, org } = useAuthStore();
  const tab = (isAdmin && TABS.find((t) => t.value === params.get('tab'))?.value) || 'account';

  if (!user || !org) return null;
  return (
    <>
      <PageHeader title="Configurações">
        {isAdmin && <Segmented label="Seção" options={[...TABS]} value={tab} onChange={(value) => setParams({ tab: value })} />}
      </PageHeader>
      <div>
        {tab === 'account' && <AccountSettings user={user} />}
        {tab === 'brand' && <BrandSettings org={org} />}
        {tab === 'plan' && <PlanUsage org={org} />}
      </div>
    </>
  );
}

function PlanUsage({ org }: { org: Org }) {
  const { data: cameras } = useCameras();
  const { data: team } = useQuery({ queryKey: ['team'], queryFn: teamApi.list });
  return (
    <Section title={`Plano ${PLANS[org.plan]}`} description="Quanto do plano já está em uso.">
      <div className="space-y-5">
        <Usage label="Câmeras" used={cameras?.length} limit={org.max_cameras} />
        <Usage label="Pessoas" used={team?.length} limit={org.max_users} />
      </div>
      <p className="mt-6 border-t pt-5 text-sm text-muted-foreground">
        As gravações ficam guardadas por {org.retention_days === 1 ? '1 dia' : `${org.retention_days} dias`}. Depois disso, são apagadas sozinhas.
      </p>
    </Section>
  );
}

function Usage({ label, used, limit }: { label: string; used: number | undefined; limit: number }) {
  return (
    <div>
      <p className="mb-2 flex justify-between text-sm"><span>{label}</span><span className="tabular-nums text-muted-foreground">{used ?? '…'} de {limit}</span></p>
      <meter aria-label={label} min={0} max={limit} value={used ?? 0} className="sr-only" />
      <div aria-hidden className="h-2 overflow-hidden rounded-full bg-raised">
        <div className={used != null && used >= limit ? 'h-full bg-danger' : 'h-full bg-primary'} style={{ width: `${Math.min(100, ((used ?? 0) / limit) * 100)}%` }} />
      </div>
    </div>
  );
}
