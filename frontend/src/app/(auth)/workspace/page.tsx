'use client';
// @path frontend/src/app/(auth)/workspace/page.tsx
// @owner frontend
// @responsibility Escolher a organização, para quem participa de mais de uma
import { ChevronRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ButtonLink, Spinner } from '@/components/ui/Button';
import { authApi, continueLogin } from '@/lib/api/auth';
import { apiErrorMessage } from '@/lib/api/client';
import { ROLES } from '@/lib/utils/labels';
import type { OrgOption } from '@/types';

export default function WorkspacePage() {
  const router = useRouter();
  const [orgs, setOrgs] = useState<OrgOption[]>([]);
  const enter = useMutation({
    mutationFn: (org: OrgOption) => authApi.selectOrg(sessionStorage.getItem('pending_temp_token') ?? '', org.id),
    onSuccess: (response) => router.push(continueLogin(response)),
  });

  useEffect(() => {
    const pending = sessionStorage.getItem('pending_orgs');
    if (pending) setOrgs(JSON.parse(pending));
    else router.replace('/overview');
  }, [router]);

  return (
    <>
      <h1 className="mb-6 font-display text-xl font-semibold">Onde você quer entrar?</h1>
      <ul className="divide-y rounded-lg border bg-card">
        {orgs.map((org) => (
          <li key={org.id}>
            <button type="button" disabled={enter.isPending || enter.isSuccess} onClick={() => enter.mutate(org)} className="flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-raised disabled:opacity-60">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-raised font-display font-semibold text-primary-text">
                {/* eslint-disable-next-line @next/next/no-img-element -- o endereço é livre, fora do que o next/image aceita */}
                {org.logo_url ? <img src={org.logo_url} alt="" width={40} height={40} className="h-full w-full object-contain" /> : org.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{org.name}</span>
                <span className="block text-sm text-muted-foreground">{ROLES[org.role].label}</span>
              </span>
              {enter.variables?.id === org.id && !enter.isError ? <Spinner /> : <ChevronRight aria-hidden className="h-4 w-4 text-muted-foreground" />}
            </button>
          </li>
        ))}
      </ul>
      {enter.isError && <p role="alert" className="mt-4 text-sm text-danger">{apiErrorMessage(enter.error, 'O servidor não respondeu. Tente de novo.')}</p>}
      <ButtonLink href="/login" variant="ghost" className="mt-6 w-full">Usar outra conta</ButtonLink>
    </>
  );
}
