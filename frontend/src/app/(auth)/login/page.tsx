'use client';
// @path frontend/src/app/(auth)/login/page.tsx
// @owner frontend
// @responsibility Entrar com e-mail e senha
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { PasswordField, TextField } from '@/components/ui/Field';
import { authApi, continueLogin } from '@/lib/api/auth';
import { apiErrorMessage } from '@/lib/api/client';

const REASONS: Record<string, string> = {
  senha: 'Senha trocada. Entre com a nova.',
  expirou: 'Sua sessão expirou. Entre de novo.',
};

/** Fora do formulário: ler o endereço suspende a renderização, e a tela de login precisa vir pronta do servidor. */
function Reason() {
  const text = REASONS[useSearchParams().get('motivo') ?? ''];
  return text ? <p role="status" className="mb-6 border-l-4 border-warning py-1 pl-3 text-sm">{text}</p> : null;
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const login = useMutation({
    mutationFn: () => authApi.login(email.trim(), password),
    onSuccess: (response) => router.push(continueLogin(response)),
  });

  return (
    <>
      <h1 className="mb-6 font-display text-2xl font-semibold">Entrar</h1>
      <Suspense><Reason /></Suspense>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); login.mutate(); }}>
        <TextField label="E-mail" type="email" name="email" autoComplete="username" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordField label="Senha" name="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {login.isError && <p role="alert" className="text-sm text-danger">{apiErrorMessage(login.error, 'O servidor não respondeu. Confira sua conexão e tente de novo.')}</p>}
        <Button type="submit" loading={login.isPending || login.isSuccess} className="w-full">Entrar</Button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">Esqueceu a senha? Peça a um administrador da sua organização.</p>
    </>
  );
}
