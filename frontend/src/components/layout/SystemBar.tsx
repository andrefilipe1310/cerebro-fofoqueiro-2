'use client';
// @path frontend/src/components/layout/SystemBar.tsx
// @owner frontend
// @responsibility Barra do topo: quantas câmeras estão no ar, hora certa, modo claro/noturno e conta
import * as Menu from '@radix-ui/react-dropdown-menu';
import { LogOut, Settings, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useCameras } from '@/lib/hooks/useCameras';
import { useLogout } from '@/lib/hooks/useSession';
import { cn } from '@/lib/utils/cn';
import { formatShortDay, formatTime } from '@/lib/utils/date';
import { ROLES } from '@/lib/utils/labels';
import type { Org, User } from '@/types';

export function SystemBar({ user, org, children }: { user: User; org: Org; children: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b bg-card px-4">
      {children}
      <CameraCount />
      <div className="ml-auto flex items-center gap-1">
        <Clock />
        <ThemeToggle />
        <AccountMenu user={user} org={org} />
      </div>
    </header>
  );
}

function CameraCount() {
  const { data: cameras } = useCameras();
  if (!cameras?.length) return null;
  const count = (status: string) => cameras.filter((c) => c.status === status).length;
  const items = [
    { status: 'ONLINE', total: count('ONLINE'), label: 'no ar', dot: 'bg-success', always: true },
    { status: 'UNKNOWN', total: count('UNKNOWN'), label: 'conectando', dot: 'bg-warning' },
    { status: 'OFFLINE', total: count('OFFLINE'), label: 'fora do ar', dot: 'bg-danger' },
  ].filter((item) => item.total || item.always);
  return (
    <nav aria-label="Situação das câmeras" className="flex items-center gap-1 text-sm">
      {items.map(({ status, total, label, dot }) => (
        <Link key={status} href={`/cameras?status=${status}`} className="flex h-9 items-center gap-2 rounded-md px-2 hover:bg-raised">
          <span aria-hidden className={cn('h-2 w-2 rounded-full', dot)} />
          <span className="font-semibold tabular-nums">{total}</span>
          <span className={cn('text-muted-foreground', status !== 'OFFLINE' ? 'hidden sm:inline' : 'sr-only sm:not-sr-only')}>{label}</span>
        </Link>
      ))}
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
    <p className="mr-2 hidden items-baseline gap-2.5 whitespace-nowrap text-sm md:flex">
      <span className="text-muted-foreground">{formatShortDay(now)}</span>
      <time className="font-mono font-medium tabular-nums">{formatTime(now)}</time>
    </p>
  );
}

const item = 'flex h-10 cursor-pointer select-none items-center gap-3 rounded px-3 text-sm outline-none data-[highlighted]:bg-raised';

function AccountMenu({ user, org }: { user: User; org: Org }) {
  const logout = useLogout();
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <Button variant="ghost" icon aria-label="Sua conta"><UserRound aria-hidden className="h-4 w-4" /></Button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={6} className="z-30 w-64 rounded-lg border bg-card p-1 shadow-lg shadow-black/15 focus-visible:ring-0 dark:shadow-black/40">
          <div className="mb-1 border-b px-3 py-2.5 text-sm">
            <p className="truncate font-medium">{org.name}</p>
            <p className="truncate text-muted-foreground">{user.email}</p>
            <p className="text-muted-foreground">{ROLES[user.role].label}</p>
          </div>
          <Menu.Item asChild className={item}><Link href="/settings"><Settings aria-hidden className="h-4 w-4" /> Configurações</Link></Menu.Item>
          <Menu.Item className={item} onSelect={() => logout()}><LogOut aria-hidden className="h-4 w-4" /> Sair</Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
