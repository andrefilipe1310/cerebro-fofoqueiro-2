'use client';
// @path frontend/src/app/(auth)/layout.tsx
// @owner frontend
// @responsibility Moldura do login, com a marca de quem é dono do domínio acessado
// @see docs/MULTI_TENANCY.md#white-label
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Brand } from '@/components/ui/Logo';
import { orgsApi } from '@/lib/api/orgs';
import { applyColor, colorFromCss } from '@/lib/utils/branding';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  // Domínio sem dono responde 404: fica a marca do Fofoqueiro
  const { data: brand } = useQuery({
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
    <main className="flex min-h-dvh flex-col items-center justify-center p-5">
      <div className="w-full max-w-sm">
        <Brand name={brand?.name} logoUrl={brand?.logo_url} className="mb-10 text-2xl" />
        {children}
      </div>
    </main>
  );
}
