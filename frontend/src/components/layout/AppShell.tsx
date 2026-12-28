'use client';
// @path frontend/src/components/layout/AppShell.tsx
// @owner frontend
// @responsibility Moldura das telas internas: menu, situação do sistema, sessão e alertas em tempo real
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  Activity, Bell, Camera, Grid2x2, History, Map as MapIcon, Menu, PanelLeftClose, PanelLeftOpen, ScrollText, Settings, Users, type LucideIcon,
} from 'lucide-react';
import { Button, Spinner } from '@/components/ui/Button';
import { Brand, Mark } from '@/components/ui/Logo';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, LoadError } from '@/components/ui/Page';
import { useAlertStream, usePendingAlerts } from '@/lib/hooks/useAlerts';
import { useSession } from '@/lib/hooks/useSession';
import { useStoredFlag } from '@/lib/hooks/useStoredFlag';
import { useSystemStatus } from '@/lib/hooks/useSystemStatus';
import { cn } from '@/lib/utils/cn';
import type { Org, User } from '@/types';
import { SystemBar } from './SystemBar';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  adminOnly?: boolean;
}

const WATCH: NavItem[] = [
  { href: '/mosaic', label: 'Ao vivo', icon: Grid2x2 },
  { href: '/recordings', label: 'Gravações', icon: History },
  { href: '/alerts', label: 'Alertas', icon: Bell },
  { href: '/overview', label: 'Visão geral', icon: Activity },
  { href: '/map', label: 'Mapa', icon: MapIcon },
];

const MANAGE: NavItem[] = [
  { href: '/cameras', label: 'Câmeras', icon: Camera },
  { href: '/team', label: 'Equipe', icon: Users, adminOnly: true },
  { href: '/audit', label: 'Auditoria', icon: ScrollText, adminOnly: true },
  { href: '/settings', label: 'Configurações', icon: Settings },
];

const ON_PHONE_BAR = WATCH.slice(0, 4);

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
  const [narrow, toggleNarrow] = useStoredFlag('menu-estreito', false);
  const connected = useAlertStream(org.id);
  const { apiOnline } = useSystemStatus();
  const pending = usePendingAlerts().data?.totalElements ?? 0;

  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const manage = MANAGE.filter((item) => !item.adminOnly || user.role === 'ADMIN');
  const forbidden = MANAGE.some((item) => isCurrent(item.href)) && !manage.some((item) => isCurrent(item.href));
  const badge = (href: string) => (href === '/alerts' ? pending : 0);

  const link = (item: NavItem, iconOnly = false) => (
    <NavLink key={item.href} item={item} current={isCurrent(item.href)} badge={badge(item.href)} iconOnly={iconOnly} onClick={() => setMenuOpen(false)} />
  );
  const Collapse = narrow ? PanelLeftOpen : PanelLeftClose;

  return (
    <div className="min-h-dvh lg:flex lg:h-dvh lg:overflow-hidden">
      <a href="#conteudo" className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Ir para o conteúdo
      </a>

      <aside className={cn('hidden shrink-0 flex-col border-r bg-card lg:flex', narrow ? 'w-16' : 'w-56')}>
        <Link href="/mosaic" aria-label={narrow ? 'Ao vivo' : undefined} className={cn('flex h-14 shrink-0 items-center rounded-md px-4', narrow && 'justify-center px-0')}>
          {narrow ? <Mark /> : <Brand name={org.name} logoUrl={org.logo_url} />}
        </Link>
        <nav aria-label="Principal" className="flex-1 space-y-0.5 overflow-y-auto px-2 py-3">
          {WATCH.map((item) => link(item, narrow))}
          <div className="!my-3 border-t" />
          {manage.map((item) => link(item, narrow))}
        </nav>
        <div className="border-t p-2">
          <Button variant="ghost" onClick={toggleNarrow} aria-label={narrow ? 'Abrir menu' : 'Recolher menu'} title={narrow ? 'Abrir menu' : undefined} className={cn('w-full justify-start gap-3 px-3', narrow && 'justify-center px-0')}>
            <Collapse aria-hidden className="h-4 w-4" /> {!narrow && 'Recolher menu'}
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <SystemBar user={user} org={org}>
          <Link href="/mosaic" aria-label="Ao vivo" className="mr-1 rounded-md lg:hidden">
            {org.logo_url ? <Brand name={org.name} logoUrl={org.logo_url} className="max-w-[6rem]" /> : <Mark />}
          </Link>
        </SystemBar>
        {!apiOnline
          ? <Notice urgent>O servidor não está respondendo. O vídeo ao vivo continua; alertas e gravações voltam sozinhos.</Notice>
          : !connected && <Notice>Sem alertas em tempo real. Tentando de novo; enquanto isso, a lista atualiza a cada 30&nbsp;segundos.</Notice>}
        <main id="conteudo" tabIndex={-1} className="relative min-w-0 flex-1 focus-visible:ring-0 lg:min-h-0 lg:overflow-y-auto">
          <div className="p-4 pb-24 sm:p-6 sm:pb-24 lg:pb-6">
            {forbidden ? <EmptyState title="Só administradores entram aqui">Peça a um administrador da sua organização para mudar o seu acesso.</EmptyState> : children}
          </div>
        </main>
      </div>

      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t bg-card pb-safe lg:hidden">
        {ON_PHONE_BAR.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={isCurrent(href) ? 'page' : undefined}
            className={cn('relative flex h-16 flex-col items-center justify-center gap-1 text-xs', isCurrent(href) ? 'font-medium text-primary-text' : 'text-muted-foreground')}>
            <Icon aria-hidden className="h-5 w-5" /> {label}
            {badge(href) > 0 && <Badge count={badge(href)} className="absolute right-1/2 top-1.5 translate-x-6" />}
          </Link>
        ))}
        <button type="button" onClick={() => setMenuOpen(true)} className="flex h-16 flex-col items-center justify-center gap-1 text-xs text-muted-foreground">
          <Menu aria-hidden className="h-5 w-5" /> Mais
        </button>
      </nav>
      <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="Mais">
        <nav aria-label="Mais telas" className="space-y-1">
          {WATCH.filter((item) => !ON_PHONE_BAR.includes(item)).concat(manage).map((item) => link(item))}
        </nav>
      </Modal>
    </div>
  );
}

interface NavLinkProps {
  item: NavItem;
  current: boolean;
  badge: number;
  iconOnly: boolean;
  onClick: () => void;
}

function NavLink({ item: { href, label, icon: Icon }, current, badge, iconOnly, onClick }: NavLinkProps) {
  return (
    <Link href={href} onClick={onClick} aria-current={current ? 'page' : undefined} aria-label={iconOnly ? label : undefined} title={iconOnly ? label : undefined}
      className={cn(
        'relative flex h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors',
        iconOnly && 'justify-center px-0',
        current ? 'bg-primary/15 font-medium text-primary-text' : 'text-muted-foreground hover:bg-raised hover:text-foreground'
      )}>
      <Icon aria-hidden className="h-[18px] w-[18px]" />
      {!iconOnly && <span className="flex-1">{label}</span>}
      {badge > 0 && <Badge count={badge} className={iconOnly ? 'absolute right-0.5 top-0.5 h-4 min-w-4 px-1 text-[10px]' : undefined} />}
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
function Notice({ urgent, children }: { urgent?: boolean; children: React.ReactNode }) {
  return (
    <p role="status" className={cn('shrink-0 border-b px-4 py-2 text-center text-sm', urgent ? 'bg-warning/15 font-medium text-foreground' : 'animate-[aparecer_0s_4s_both] bg-raised text-muted-foreground')}>
      {children}
    </p>
  );
}
