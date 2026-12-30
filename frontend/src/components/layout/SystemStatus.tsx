'use client';
// @path frontend/src/components/layout/SystemStatus.tsx
// @owner frontend
// @responsibility Lado direito do topo: quantas câmeras estão no ar, hora certa, modo claro/noturno e conta
import * as Menu from '@radix-ui/react-dropdown-menu';
import { LogOut, Settings, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { StatusDot } from '@/components/features/cameras/StatusBadge';
import { Button } from '@/components/ui/Button';
import { menuClass, menuItemClass } from '@/components/ui/menu';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useCameras } from '@/lib/hooks/useCameras';
import { useLogout } from '@/lib/hooks/useSession';
import { cn } from '@/lib/utils/cn';
import { formatShortDay, formatTime } from '@/lib/utils/date';
import { ROLES } from '@/lib/utils/labels';
import type { Org, User } from '@/types';

export function SystemStatus({ user, org }: { user: User; org: Org }) {
  return (
    <div className="ml-auto flex items-center gap-1">
      <CameraCount />
      <Clock />
      <ThemeToggle />
      <AccountMenu user={user} org={org} />
    </div>
  );
}

function CameraCount() {
  const { data: cameras } = useCameras();
  if (!cameras?.length) return null;
  const count = (status: string) => cameras.filter((c) => c.status === status).length;
  const [online, connecting, offline] = [count('ONLINE'), count('UNKNOWN'), count('OFFLINE')];
  const link = 'flex h-8 items-center gap-2 whitespace-nowrap rounded-md px-2 tabular-nums';
  return (
    <nav aria-label="Situação das câmeras" className="flex items-center gap-1 text-sm lg:mr-2">
      <Link href="/cameras?status=ONLINE" className={cn(link, 'hover:bg-white/10')}><StatusDot status="ONLINE" />{online}<span className="sr-only xl:not-sr-only">no ar</span></Link>
      {!!connecting && <Link href="/cameras?status=UNKNOWN" className={cn(link, 'hover:bg-white/10')}><StatusDot status="UNKNOWN" />{connecting}<span className="sr-only xl:not-sr-only">conectando</span></Link>}
      {/* Só aparece quando existe, e por isso pode gritar */}
      {!!offline && <Link href="/cameras?status=OFFLINE" className={cn(link, 'bg-danger-solid font-semibold text-white hover:bg-danger-solid/85')}>{offline}<span>fora do ar</span></Link>}
    </nav>
  );
}

function Clock() {
  // A hora do servidor de páginas não é a de quem vê
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1_000);
    return () => clearInterval(timer);
  }, []);
  if (!now) return null;
  return (
    <p className="mr-2 hidden items-baseline gap-2.5 whitespace-nowrap text-sm md:flex lg:hidden xl:flex">
      <span className="text-muted-foreground xl:hidden 2xl:inline">{formatShortDay(now)}</span>
      <time className="font-medium tabular-nums">{formatTime(now)}</time>
    </p>
  );
}

function AccountMenu({ user, org }: { user: User; org: Org }) {
  const logout = useLogout();
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <Button variant="ghost" icon aria-label="Sua conta"><UserRound aria-hidden className="h-4 w-4" /></Button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={6} className={cn(menuClass, 'w-64')}>
          <div className="mb-1 border-b px-3 py-2.5 text-sm">
            <p className="truncate font-medium">{org.name}</p>
            <p className="truncate text-muted-foreground">{user.email}</p>
            <p className="text-muted-foreground">{ROLES[user.role].label}</p>
          </div>
          <Menu.Item asChild className={menuItemClass}><Link href="/settings"><Settings aria-hidden className="h-4 w-4" /> Configurações</Link></Menu.Item>
          <Menu.Item className={menuItemClass} onSelect={() => logout()}><LogOut aria-hidden className="h-4 w-4" /> Sair</Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
