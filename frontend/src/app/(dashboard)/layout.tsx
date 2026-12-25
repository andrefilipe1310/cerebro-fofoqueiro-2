// @path frontend/src/app/(dashboard)/layout.tsx
// @owner frontend
// @responsibility Layout das telas que exigem login
import { Suspense } from 'react';
import { AppShell } from '@/components/layout/AppShell';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell>
      {/* As telas leem filtros do endereço, o que o Next.js só permite dentro de Suspense */}
      <Suspense>{children}</Suspense>
    </AppShell>
  );
}
