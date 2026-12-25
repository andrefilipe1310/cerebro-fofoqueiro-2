'use client';
// @path frontend/src/components/features/settings/BrandSettings.tsx
// @owner frontend
// @responsibility Nome, logo, cor e domínio da organização, com prévia antes de salvar
// @see docs/MULTI_TENANCY.md#white-label
import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { Brand } from '@/components/ui/Logo';
import { apiErrorMessage } from '@/lib/api/client';
import { orgsApi } from '@/lib/api/orgs';
import { applyColor, colorFromCss, cssFromColor, DEFAULT_COLOR } from '@/lib/utils/branding';
import { shrinkImage } from '@/lib/utils/file';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
import type { Org } from '@/types';

export function BrandSettings({ org }: { org: Org }) {
  const setOrg = useAuthStore((s) => s.setOrg);
  const savedColor = colorFromCss(org.css_override) ?? DEFAULT_COLOR;
  const [name, setName] = useState(org.name);
  const [domain, setDomain] = useState(org.domain ?? '');
  const [logo, setLogo] = useState(org.logo_url ?? '');
  const [color, setColor] = useState(savedColor);

  // A tela inteira muda junto com a escolha; sair sem salvar devolve a cor anterior
  useEffect(() => {
    applyColor(color === DEFAULT_COLOR ? null : color);
    return () => applyColor(savedColor === DEFAULT_COLOR ? null : savedColor);
  }, [color, savedColor]);

  const save = useMutation({
    mutationFn: () => orgsApi.update({
      name: name.trim(),
      domain: domain.trim(),
      logo_url: logo,
      css_override: color === DEFAULT_COLOR ? '' : cssFromColor(color),
    }),
    onSuccess: (updated) => {
      setOrg(updated);
      toast('success', 'Organização atualizada');
    },
  });

  const pickLogo = async (file: File | undefined) => {
    if (!file) return;
    try {
      setLogo(await shrinkImage(file, 480, 160));
    } catch {
      toast('error', 'Este arquivo não é uma imagem que o navegador consiga abrir.');
    }
  };

  return (
    <form className="space-y-6 rounded-lg border bg-card p-6" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <TextField label="Nome" required maxLength={255} value={name} onChange={(e) => setName(e.target.value)} />

      <div>
        <p className="mb-1.5 text-sm font-medium">Logo</p>
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex h-16 w-48 items-center justify-center rounded-md border bg-background px-3"><Brand name={name} logoUrl={logo || null} className={logo ? 'object-center' : 'text-base'} /></span>
          <label className="inline-flex h-10 cursor-pointer items-center rounded-md border border-input px-4 text-sm font-medium hover:bg-raised has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
            Escolher imagem
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => { pickLogo(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          {logo && <Button variant="ghost" onClick={() => setLogo('')}>Remover</Button>}
        </div>
        <p className="mt-1.5 text-sm text-muted-foreground">Aparece no menu e no login, sobre fundo escuro.</p>
      </div>

      <div>
        <label htmlFor="brand-color" className="mb-1.5 block text-sm font-medium">Cor principal</label>
        <div className="flex items-center gap-3">
          <input id="brand-color" type="color" value={color} onChange={(e) => setColor(e.target.value.toUpperCase())} className="h-10 w-16 cursor-pointer rounded-md border border-input bg-background p-1" />
          <code className="font-mono text-sm">{color}</code>
          {color !== DEFAULT_COLOR && <Button variant="ghost" onClick={() => setColor(DEFAULT_COLOR)}>Voltar ao padrão</Button>}
        </div>
      </div>

      <TextField label="Domínio próprio" placeholder="cameras.suaempresa.com.br" spellCheck={false} autoCapitalize="none" value={domain} onChange={(e) => setDomain(e.target.value)}
        hint="Quem abrir o login por este endereço vê a sua marca. O domínio precisa apontar para o servidor." />

      {save.isError && <p role="alert" className="text-sm text-danger">{apiErrorMessage(save.error, 'Não foi possível salvar.')}</p>}
      <Button type="submit" loading={save.isPending}>Salvar</Button>
    </form>
  );
}
