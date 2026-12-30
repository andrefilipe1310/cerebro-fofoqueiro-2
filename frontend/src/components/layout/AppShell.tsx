'use client';
// @path frontend/src/components/layout/AppShell.tsx
// @owner frontend
// @responsibility Moldura das telas internas: abas no topo, situação do sistema, sessão e alertas em tempo real
import * as Menu from '@radix-ui/react-dropdown-menu';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  Activity, Bell, Camera, ChevronDown, Grid2x2, History, Map as MapIcon, Menu as MenuIcon, ScrollText, Settings, Users, type LucideIcon,
} from 'lucide-react';
import { Spinner } from '@/components/ui/Button';
import { Brand, Mark } from '@/components/ui/Logo';
import { menuClass, menuItemClass } from '@/components/ui/menu';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, LoadError } from '@/components/ui/Page';
import { useAlertStream, usePendingAlerts } from '@/lib/hooks/useAlerts';
import { useSession } from '@/lib/hooks/useSession';
import { useSystemStatus } from '@/lib/hooks/useSystemStatus';
import { cn } from '@/lib/utils/cn';
import type { Org, User } from '@/types';
import { SystemStatus } from './SystemStatus';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  adminOnly?: boolean;
}

const TABS: NavItem[] = [
  { href: '/mosaic', label: 'Ao vivo', icon: Grid2x2 },
  { href: '/recordings', label: 'Gravações', icon: History },
  { href: '/alerts', label: 'Alertas', icon: Bell },
  { href: '/overview', label: 'Visão geral', icon: Activity },
  { href: '/map', label: 'Mapa', icon: MapIcon },
  { href: '/cameras', label: 'Câmeras', icon: Camera },
];

const MANAGE: NavItem[] = [
  { href: '/team', label: 'Equipe', icon: Users, adminOnly: true },
  { href: '/audit', label: 'Auditoria', icon: ScrollText, adminOnly: true },
  { href: '/settings', label: 'Configurações', icon: Settings },
];

const ON_PHONE_BAR = TABS.slice(0, 4);

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, org, isError, retry } = useSession();

  // Com a sessão em mãos, a falha de uma renovação não pode tirar o vídeo da tela
  if (!user || !org) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-6">
        {isError ? <LoadError what="sua sessão" onRetry={retry} /> : <Spinner className="h-8 w-8 text-primary-text" />}
      </main>
    );
  }
  return <Shell user={user} org={org}>{children}</Shell>;
}

function Shell({ user, org, children }: { user: User; org: Org; children: React.ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const connected = useAlertStream(org.id);
  const { apiOnline } = useSystemStatus();
  const pending = usePendingAlerts().data?.totalElements ?? 0;

  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const manage = MANAGE.filter((item) => !item.adminOnly || user.role === 'ADMIN');
  const forbidden = MANAGE.some((item) => isCurrent(item.href)) && !manage.some((item) => isCurrent(item.href));
  const badge = (href: string) => (href === '/alerts' ? pending : 0);

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      <a href="#conteudo" className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Ir para o conteúdo
      </a>

      <header className="dark sticky top-0 z-20 flex h-14 shrink-0 items-center gap-4 bg-bar px-4 text-foreground lg:h-[3.25rem]">
        <Link href="/mosaic" aria-label={org.logo_url ? `${org.name}, ao vivo` : 'Fofoqueiro, ao vivo'} className="shrink-0 rounded-md">
          {org.logo_url ? <Brand name={org.name} logoUrl={org.logo_url} className="max-w-[7rem] lg:max-w-[10rem]" /> : <><Mark className="xl:hidden" /><Brand className="hidden xl:flex" /></>}
        </Link>
        <nav aria-label="Principal" className="hidden self-end lg:flex">
          {TABS.map((item) => <Tab key={item.href} item={item} current={isCurrent(item.href)} badge={badge(item.href)} />)}
          {manage.length > 1 ? <ManageMenu items={manage} current={manage.some((item) => isCurrent(item.href))} /> : manage.map((item) => <Tab key={item.href} item={item} current={isCurrent(item.href)} badge={0} />)}
        </nav>
        <SystemStatus user={user} org={org} />
      </header>

      {!apiOnline
        ? <Notice urgent>O servidor não está respondendo. O vídeo ao vivo continua; alertas e gravações voltam sozinhos.</Notice>
        : !connected && <Notice>Sem alertas em tempo real. Tentando de novo; enquanto isso, a lista atualiza a cada 30&nbsp;segundos.</Notice>}
      <main id="conteudo" tabIndex={-1} className="relative min-w-0 flex-1 focus-visible:ring-0 lg:min-h-0 lg:overflow-y-auto">
        <div className="px-4 pb-24 pt-5 lg:px-8 lg:pb-10 lg:pt-7">
          {forbidden ? <EmptyState title="Só administradores entram aqui">Peça a um administrador da sua organização para mudar o seu acesso.</EmptyState> : children}
        </div>
      </main>

      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-20 dark grid grid-cols-5 bg-bar pb-safe lg:hidden">
        {ON_PHONE_BAR.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={isCurrent(href) ? 'page' : undefined}
            className={cn('relative flex h-16 flex-col items-center justify-center gap-1 text-xs', isCurrent(href) ? 'bg-page font-semibold text-page-ink' : 'text-muted-foreground')}>
            <Icon aria-hidden className="h-5 w-5" /> {label}
            {badge(href) > 0 && <Badge count={badge(href)} className="absolute right-1/2 top-1.5 translate-x-6" />}
          </Link>
        ))}
        <button type="button" onClick={() => setMenuOpen(true)} className="flex h-16 flex-col items-center justify-center gap-1 text-xs text-muted-foreground">
          <MenuIcon aria-hidden className="h-5 w-5" /> Mais
        </button>
      </nav>
      <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="Mais">
        <nav aria-label="Mais telas" className="registro">
          {TABS.filter((item) => !ON_PHONE_BAR.includes(item)).concat(manage).map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} onClick={() => setMenuOpen(false)} aria-current={isCurrent(href) ? 'page' : undefined} className={cn('flex h-12 items-center gap-3', isCurrent(href) && 'font-semibold')}>
              <Icon aria-hidden className="h-5 w-5 text-muted-foreground" /> {label}
            </Link>
          ))}
        </nav>
      </Modal>
    </div>
  );
}

/** A aba atual tem a cor da página e emenda com ela, como a orelha de uma pasta. */
const tab = (current: boolean) =>
  cn('flex h-10 items-center gap-2 whitespace-nowrap rounded-t-md px-2.5 text-sm transition-colors focus-visible:ring-inset focus-visible:ring-offset-0 xl:px-4',
    current ? 'bg-page font-semibold text-page-ink' : 'text-foreground/75 hover:bg-white/10 hover:text-foreground');

function Tab({ item: { href, label }, current, badge }: { item: NavItem; current: boolean; badge: number }) {
  return (
    <Link href={href} aria-current={current ? 'page' : undefined} className={tab(current)}>
      {label}
      {badge > 0 && <Badge count={badge} />}
    </Link>
  );
}

function ManageMenu({ items, current }: { items: NavItem[]; current: boolean }) {
  return (
    <Menu.Root>
      <Menu.Trigger className={tab(current)}>Administração <ChevronDown aria-hidden className="h-3.5 w-3.5" /></Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="start" sideOffset={6} className={menuClass}>
          {items.map(({ href, label }) => <Menu.Item key={href} asChild className={menuItemClass}><Link href={href}>{label}</Link></Menu.Item>)}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

function Badge({ count, className }: { count: number; className?: string }) {
  return (
    <span className={cn('flex h-5 min-w-5 items-center justify-center rounded-sm bg-danger-solid px-1.5 text-xs font-semibold tabular-nums text-white', className)}>
      {count > 99 ? '99+' : count}<span className="sr-only"> pendentes</span>
    </span>
  );
}

/** Só aparece se demorar: a conexão normal leva menos de um segundo. */
function Notice({ urgent, children }: { urgent?: boolean; children: React.ReactNode }) {
  return (
    <p role="status" className={cn('shrink-0 px-4 py-2 text-center text-sm', urgent ? 'bg-warning font-medium text-background' : 'animate-[aparecer_0s_4s_both] bg-raised text-muted-foreground')}>
      {children}
    </p>
  );
}
