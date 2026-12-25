'use client';
// @path frontend/src/app/(auth)/login/page.tsx
// @owner frontend
// @responsibility Entrar com e-mail e senha
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { PasswordField, TextField } from '@/components/ui/Field';
import { authApi, continueLogin } from '@/lib/api/auth';
import { apiErrorMessage } from '@/lib/api/client';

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
      <h1 className="mb-6 font-display text-xl font-semibold">Entrar</h1>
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
