'use client';
// @path frontend/src/app/(auth)/2fa/page.tsx
// @owner frontend
// @responsibility Segunda etapa do login: código do aplicativo autenticador
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button, ButtonLink } from '@/components/ui/Button';
import { CodeField } from '@/components/ui/Field';
import { authApi, continueLogin } from '@/lib/api/auth';
import { apiErrorMessage } from '@/lib/api/client';

export default function TwoFactorPage() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const verify = useMutation({
    mutationFn: (value: string) => authApi.verify2fa(sessionStorage.getItem('temp_token') ?? '', value),
    onSuccess: (response) => router.push(continueLogin(response)),
    onError: () => setCode(''),
  });

  return (
    <>
      <h1 className="font-display text-2xl font-semibold">Código de verificação</h1>
      <p className="mb-6 mt-2 text-sm text-muted-foreground">Abra seu aplicativo autenticador e digite o código de 6 números.</p>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); verify.mutate(code); }}>
        <CodeField label="Código" autoFocus value={code} onChange={(value) => { setCode(value); if (value.length === 6) verify.mutate(value); }}
          error={verify.isError ? apiErrorMessage(verify.error, 'O servidor não respondeu. Tente de novo.') : null} />
        <Button type="submit" loading={verify.isPending || verify.isSuccess} disabled={code.length !== 6} className="w-full">Entrar</Button>
        <ButtonLink href="/login" variant="ghost" className="w-full">Voltar</ButtonLink>
      </form>
    </>
  );
}
