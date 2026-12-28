'use client';
// @path frontend/src/app/(dashboard)/team/page.tsx
// @owner frontend
// @responsibility Quem tem acesso à organização e o que cada pessoa pode fazer
import { Plus, ShieldCheck, ShieldOff, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { inputClass, PasswordField, SelectField, TextField } from '@/components/ui/Field';
import { ConfirmModal, Modal } from '@/components/ui/Modal';
import { LoadError, PageHeader, Skeleton } from '@/components/ui/Page';
import { apiErrorMessage } from '@/lib/api/client';
import { teamApi } from '@/lib/api/orgs';
import { cn } from '@/lib/utils/cn';
import { ROLES } from '@/lib/utils/labels';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
import type { User, UserRole } from '@/types';

const roleOptions = Object.entries(ROLES).map(([value, { label }]) => <option key={value} value={value}>{label}</option>);

export default function TeamPage() {
  const queryClient = useQueryClient();
  const { user: me, org } = useAuthStore();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<User | null>(null);
  const { data: team, isError, refetch } = useQuery({ queryKey: ['team'], queryFn: teamApi.list });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['team'] });

  const changeRole = useMutation({
    mutationFn: ({ user, role }: { user: User; role: UserRole }) => teamApi.changeRole(user.id, role),
    onSuccess: (_, { user, role }) => toast('success', `${user.email} agora é ${ROLES[role].label.toLowerCase()}`),
    onError: (error) => toast('error', apiErrorMessage(error, 'Não foi possível mudar o acesso.')),
    onSettled: refresh,
  });

  const remove = async (user: User) => {
    try {
      await teamApi.remove(user.id);
    } catch (error) {
      toast('error', apiErrorMessage(error, 'Não foi possível remover.'));
      throw error;
    }
    toast('success', `${user.email} não tem mais acesso`);
    refresh();
  };

  if (isError && !team) return <LoadError what="a equipe" onRetry={refetch} />;
  const full = !!team && !!org && team.length >= org.max_users;

  return (
    <>
      <PageHeader title="Equipe" description={team && org && `${team.length} de ${org.max_users} pessoas do seu plano`}>
        <Button disabled={!team || full} onClick={() => setAdding(true)}><Plus aria-hidden className="h-4 w-4" /> Adicionar pessoa</Button>
      </PageHeader>
      {full && <p className="mb-4 text-sm text-muted-foreground">O plano chegou ao limite de pessoas. Remova alguém para adicionar outra.</p>}

      {!team ? <Skeleton rows={3} /> : (
        <ul className="max-w-5xl divide-y rounded-lg border bg-card">
          {team.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
              <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 font-display font-semibold uppercase text-primary-text">{user.email[0]}</span>
              <div className="min-w-0 flex-1 basis-60">
                <p className="truncate font-medium">{user.email}{user.id === me?.id && <span className="font-normal text-muted-foreground"> (você)</span>}</p>
                <p className="text-sm text-muted-foreground">
                  {ROLES[user.role].can}
                </p>
              </div>
              <span className={cn('flex items-center gap-1.5 text-sm', user.totp_enabled ? 'text-success' : 'text-muted-foreground')}>
                {user.totp_enabled ? <ShieldCheck aria-hidden className="h-4 w-4" /> : <ShieldOff aria-hidden className="h-4 w-4" />} {user.totp_enabled ? 'Duas etapas' : 'Só senha'}
              </span>
              {user.id !== me?.id ? (
                <div className="flex items-center gap-2">
                  <select aria-label={`Acesso de ${user.email}`} value={user.role} disabled={changeRole.isPending} className={cn(inputClass, 'w-44')}
                    onChange={(e) => changeRole.mutate({ user, role: e.target.value as UserRole })}>{roleOptions}</select>
                  <Button variant="ghost" icon aria-label={`Remover ${user.email}`} onClick={() => setRemoving(user)}><Trash2 aria-hidden className="h-4 w-4" /></Button>
                </div>
              ) : <span className="w-[13.5rem] px-3 text-sm font-medium">{ROLES[user.role].label}</span>}
            </li>
          ))}
        </ul>
      )}

      <Modal open={adding} onClose={() => setAdding(false)} title="Adicionar pessoa" description="A pessoa entra com este e-mail e a senha inicial, e pode trocar a senha em Configurações.">
        <AddForm onDone={() => { setAdding(false); refresh(); }} />
      </Modal>
      <ConfirmModal
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={`Remover ${removing?.email}?`}
        description="A pessoa perde o acesso a esta organização. O que ela fez continua na auditoria."
        action="Remover acesso"
        onConfirm={() => remove(removing!)}
      />
    </>
  );
}

function AddForm({ onDone }: { onDone: () => void }) {
  const [form, setForm] = useState({ email: '', password: '', role: 'VIEWER' as UserRole });
  const create = useMutation({
    mutationFn: () => teamApi.create({ ...form, email: form.email.trim() }),
    onSuccess: () => {
      toast('success', `${form.email.trim()} já pode entrar`);
      onDone();
    },
  });

  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
      <TextField label="E-mail" type="email" autoComplete="off" spellCheck={false} required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <PasswordField label="Senha inicial" autoComplete="new-password" minLength={8} required hint="Pelo menos 8 caracteres." value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
      <SelectField label="Acesso" hint={ROLES[form.role].can} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}>{roleOptions}</SelectField>
      {create.isError && <p role="alert" className="text-sm text-danger">{apiErrorMessage(create.error, 'Não foi possível adicionar.')}</p>}
      <div className="flex justify-end"><Button type="submit" loading={create.isPending}>Adicionar</Button></div>
    </form>
  );
}
