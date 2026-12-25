'use client';
// @path frontend/src/components/features/settings/AccountSettings.tsx
// @owner frontend
// @responsibility Trocar a senha e ligar a verificação em duas etapas
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { CodeField, PasswordField } from '@/components/ui/Field';
import { useLogout } from '@/lib/hooks/useSession';
import { authApi } from '@/lib/api/auth';
import { apiErrorMessage } from '@/lib/api/client';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
import type { User } from '@/types';

export function AccountSettings({ user }: { user: User }) {
  return (
    <div className="space-y-6">
      <TwoFactor user={user} />
      <Password />
    </div>
  );
}

function TwoFactor({ user }: { user: User }) {
  const [code, setCode] = useState('');
  const { org, setSession } = useAuthStore();
  const setup = useMutation({
    mutationFn: authApi.setup2fa,
    onError: (error) => toast('error', apiErrorMessage(error, 'Não foi possível gerar o código.')),
  });
  const confirm = useMutation({
    mutationFn: () => authApi.confirm2fa(code),
    onSuccess: () => {
      setSession({ ...user, totp_enabled: true }, org!);
      toast('success', 'Verificação em duas etapas ligada');
    },
    onError: () => setCode(''),
  });

  return (
    <section className="rounded-lg border bg-card p-6">
      <h2 className="font-display text-lg font-semibold">Verificação em duas etapas</h2>
      {user.totp_enabled ? (
        <p className="mt-3 flex items-center gap-2 text-sm"><ShieldCheck aria-hidden className="h-4 w-4 text-primary-text" /> Ligada. O login pede um código do seu aplicativo autenticador.</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted-foreground">Além da senha, o login passa a pedir um código do celular. Quem descobrir sua senha não consegue ver as câmeras.</p>
          {!setup.data ? (
            <Button className="mt-5" loading={setup.isPending} onClick={() => setup.mutate()}>Ligar</Button>
          ) : (
            <form className="mt-5 flex flex-col gap-6 sm:flex-row" onSubmit={(e) => { e.preventDefault(); confirm.mutate(); }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- imagem embutida na resposta */}
              <img src={setup.data.qr_code_url} alt="QR code para o aplicativo autenticador" width={176} height={176} className="h-44 w-44 shrink-0 rounded-md bg-white p-2" />
              <div className="min-w-0 flex-1 space-y-4">
                <p className="text-sm">Leia o QR code com Google Authenticator, Authy ou similar. No celular, copie a chave: <code translate="no" className="select-all break-all font-mono text-primary-text">{setup.data.secret}</code></p>
                <CodeField label="Código que apareceu no aplicativo" value={code} onChange={setCode} error={confirm.isError ? apiErrorMessage(confirm.error, 'Não foi possível confirmar.') : null} />
                <Button type="submit" loading={confirm.isPending} disabled={code.length !== 6}>Confirmar</Button>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  );
}

function Password() {
  const logout = useLogout();
  const [form, setForm] = useState({ current: '', next: '' });
  const change = useMutation({
    mutationFn: () => authApi.changePassword(form.current, form.next),
    onSuccess: async () => {
      // O servidor encerra todas as sessões, inclusive esta
      await logout();
      toast('success', 'Senha trocada. Entre com a nova.');
    },
  });

  return (
    <section className="rounded-lg border bg-card p-6">
      <h2 className="font-display text-lg font-semibold">Trocar senha</h2>
      <p className="mt-2 text-sm text-muted-foreground">Você precisará entrar de novo em todos os aparelhos.</p>
      <form className="mt-5 max-w-sm space-y-5" onSubmit={(e) => { e.preventDefault(); change.mutate(); }}>
        <PasswordField label="Senha atual" autoComplete="current-password" required value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} />
        <PasswordField label="Nova senha" autoComplete="new-password" minLength={8} required hint="Pelo menos 8 caracteres." value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} />
        {change.isError && <p role="alert" className="text-sm text-danger">{apiErrorMessage(change.error, 'Não foi possível trocar a senha.')}</p>}
        <Button type="submit" loading={change.isPending}>Trocar senha</Button>
      </form>
    </section>
  );
}
