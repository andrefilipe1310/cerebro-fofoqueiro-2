'use client';
// @path frontend/src/components/layout/AppShell.tsx
// @owner frontend
// @responsibility Moldura das telas internas: menu, sessão e alertas em tempo real
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  Activity, Bell, Camera, Grid2x2, History, LogOut, Map as MapIcon, Menu, ScrollText, Settings, Users, type LucideIcon,
} from 'lucide-react';
import { Button, Spinner } from '@/components/ui/Button';
import { Brand } from '@/components/ui/Logo';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, LoadError } from '@/components/ui/Page';
import { useAlertStream, usePendingAlerts } from '@/lib/hooks/useAlerts';
import { useLogout, useSession } from '@/lib/hooks/useSession';
import { cn } from '@/lib/utils/cn';
import type { Org, User } from '@/types';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  adminOnly?: boolean;
}

const WATCH: NavItem[] = [
  { href: '/overview', label: 'Visão geral', icon: Activity },
  { href: '/mosaic', label: 'Mosaico', icon: Grid2x2 },
  { href: '/recordings', label: 'Gravações', icon: History },
  { href: '/alerts', label: 'Alertas', icon: Bell },
  { href: '/map', label: 'Mapa', icon: MapIcon },
];

const MANAGE: NavItem[] = [
  { href: '/cameras', label: 'Câmeras', icon: Camera },
  { href: '/team', label: 'Equipe', icon: Users, adminOnly: true },
  { href: '/audit', label: 'Auditoria', icon: ScrollText, adminOnly: true },
  { href: '/settings', label: 'Configurações', icon: Settings },
];

const ON_PHONE_BAR = ['/overview', '/mosaic', '/recordings', '/alerts'];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, org, isError, retry } = useSession();

  if (!user || !org) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-6">
        {isError ? <LoadError what="sua sessão" onRetry={retry} /> : <Spinner className="h-8 w-8 text-primary" />}
      </main>
    );
  }
  return <Shell user={user} org={org}>{children}</Shell>;
}

function Shell({ user, org, children }: { user: User; org: Org; children: React.ReactNode }) {
  const pathname = usePathname();
  const logout = useLogout();
  const [menuOpen, setMenuOpen] = useState(false);
  const connected = useAlertStream(org.id);
  const pending = usePendingAlerts().data?.totalElements ?? 0;

  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const manage = MANAGE.filter((item) => !item.adminOnly || user.role === 'ADMIN');
  const forbidden = MANAGE.some((item) => isCurrent(item.href)) && !manage.some((item) => isCurrent(item.href));
  const badge = (href: string) => (href === '/alerts' ? pending : 0);

  const link = (item: NavItem) => (
    <NavLink key={item.href} item={item} current={isCurrent(item.href)} badge={badge(item.href)} onClick={() => setMenuOpen(false)} />
  );
  const account = (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1 text-sm">
        <p className="truncate font-medium" title={org.name}>{org.name}</p>
        <p className="truncate text-muted-foreground" title={user.email}>{user.email}</p>
      </div>
      <Button variant="ghost" icon onClick={() => logout()} aria-label="Sair" title="Sair"><LogOut aria-hidden className="h-4 w-4" /></Button>
    </div>
  );

  return (
    <div className="min-h-dvh lg:flex">
      <a href="#conteudo" className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Ir para o conteúdo
      </a>

      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card lg:flex">
        <Link href="/overview" className="m-3 rounded-md px-2 py-2"><Brand name={org.name} logoUrl={org.logo_url} /></Link>
        <nav aria-label="Principal" className="flex-1 space-y-1 overflow-y-auto px-3">
          {WATCH.map(link)}
          <div className="!my-4 border-t" />
          {manage.map(link)}
        </nav>
        <div className="border-t p-3 pl-5">{account}</div>
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center border-b bg-card px-4 lg:hidden">
        <Brand name={org.name} logoUrl={org.logo_url} />
      </header>

      <main id="conteudo" tabIndex={-1} className="min-w-0 flex-1 focus-visible:ring-0">
        {!connected && <ConnectionNotice />}
        <div className="mx-auto max-w-[110rem] p-4 pb-28 sm:p-6 sm:pb-28 lg:p-8">
          {forbidden ? <EmptyState title="Só administradores entram aqui">Peça a um administrador da sua organização para mudar o seu acesso.</EmptyState> : children}
        </div>
      </main>

      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t bg-card pb-safe lg:hidden">
        {WATCH.filter((item) => ON_PHONE_BAR.includes(item.href)).map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={isCurrent(href) ? 'page' : undefined}
            className={cn('relative flex h-16 flex-col items-center justify-center gap-1 text-xs', isCurrent(href) ? 'text-primary-text' : 'text-muted-foreground')}>
            <Icon aria-hidden className="h-5 w-5" /> {label}
            {badge(href) > 0 && <Badge count={badge(href)} className="absolute right-1/2 top-1.5 translate-x-6" />}
          </Link>
        ))}
        <button type="button" onClick={() => setMenuOpen(true)} className="flex h-16 flex-col items-center justify-center gap-1 text-xs text-muted-foreground">
          <Menu aria-hidden className="h-5 w-5" /> Mais
        </button>
      </nav>
      <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="Mais">
        <nav aria-label="Mais telas" className="mb-4 space-y-1">
          {WATCH.filter((item) => !ON_PHONE_BAR.includes(item.href)).concat(manage).map(link)}
        </nav>
        <div className="border-t pt-4">{account}</div>
      </Modal>
    </div>
  );
}

function NavLink({ item: { href, label, icon: Icon }, current, badge, onClick }: { item: NavItem; current: boolean; badge: number; onClick: () => void }) {
  return (
    <Link href={href} onClick={onClick} aria-current={current ? 'page' : undefined}
      className={cn('flex h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors', current ? 'bg-raised font-medium' : 'text-muted-foreground hover:bg-raised/60 hover:text-foreground')}>
      <Icon aria-hidden className={cn('h-4 w-4', current && 'text-primary-text')} />
      <span className="flex-1">{label}</span>
      {badge > 0 && <Badge count={badge} />}
    </Link>
  );
}

function Badge({ count, className }: { count: number; className?: string }) {
  return (
    <span className={cn('flex h-5 min-w-5 items-center justify-center rounded-full bg-danger-solid px-1.5 text-xs font-semibold tabular-nums text-white', className)}>
      {count > 99 ? '99+' : count}<span className="sr-only"> pendentes</span>
    </span>
  );
}

/** Só aparece se demorar: a conexão normal leva menos de um segundo. */
function ConnectionNotice() {
  return (
    <p role="status" className="animate-[aparecer_0s_4s_both] border-b bg-raised px-4 py-2 text-center text-sm text-muted-foreground">
      Sem conexão com os alertas em tempo real. Tentando de novo; enquanto isso, a lista atualiza a cada 30&nbsp;segundos.
    </p>
  );
}
