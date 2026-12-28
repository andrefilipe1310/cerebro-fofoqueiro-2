'use client';
// @path frontend/src/app/(auth)/layout.tsx
// @owner frontend
// @responsibility Moldura do login, com a marca de quem é dono do domínio acessado
// @see docs/MULTI_TENANCY.md#white-label
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Brand, Mark } from '@/components/ui/Logo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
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
    <div className="min-h-dvh bg-card lg:grid lg:grid-cols-[minmax(28rem,2fr)_3fr]">
      <main className="flex min-h-dvh flex-col p-6 sm:p-10">
        <header className="flex items-center justify-between">
          <Brand name={brand?.name} logoUrl={brand?.logo_url} className="text-xl" />
          <ThemeToggle />
        </header>
        <div className="m-auto w-full max-w-sm py-10">{children}</div>
      </main>
      <div aria-hidden className="dark hidden grid-cols-3 grid-rows-3 gap-2 bg-stage p-2 lg:grid">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={i === 0 ? 'relative col-span-2 row-span-2 rounded-md bg-card' : 'relative rounded-md bg-card'}>
            <span className="viewfinder absolute inset-3" />
            {i === 0 && !brand && <Mark className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2" />}
          </div>
        ))}
      </div>
    </div>
  );
}
