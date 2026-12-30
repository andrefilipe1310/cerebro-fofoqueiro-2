'use client';
// @path frontend/src/app/(auth)/layout.tsx
// @owner frontend
// @responsibility Moldura do login, com a marca de quem é dono do domínio acessado
// @see docs/MULTI_TENANCY.md#white-label
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Watcher } from '@/components/features/auth/Watcher';
import { Brand } from '@/components/ui/Logo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { orgsApi } from '@/lib/api/orgs';
import { applyColor, colorFromCss } from '@/lib/utils/branding';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  // Domínio sem dono responde 404: fica a marca do Fofoqueiro
  const { data: brand, isPending } = useQuery({
    queryKey: ['branding'],
    queryFn: () => orgsApi.brandingOf(window.location.hostname),
    retry: false,
    staleTime: Infinity,
  });

  useEffect(() => {
    if (!brand) return;
    applyColor(colorFromCss(brand.css_override));
    return () => applyColor(null);
  }, [brand]);

  return (
    <div className="flex min-h-dvh lg:grid lg:grid-cols-[minmax(28rem,2fr)_3fr]">
      <main className="flex min-w-0 flex-1 flex-col p-6 sm:p-10">
        <header className="flex items-center justify-between">
          <Brand name={brand?.name} logoUrl={brand?.logo_url} className="text-xl" />
          <ThemeToggle />
        </header>
        <div className="m-auto w-full max-w-sm py-10">{children}</div>
      </main>
      <div className="dark hidden items-end overflow-hidden bg-bar lg:flex">
        {/* Com logo próprio, o personagem do Fofoqueiro não entra */}
        {!isPending && !brand?.logo_url && <Watcher className="-mb-[6%] ml-[8%] w-[92%] max-w-[56rem] shrink-0" />}
      </div>
    </div>
  );
}
