'use client';
// @path frontend/src/components/features/cameras/CameraPanel.tsx
// @owner frontend
// @responsibility Lista lateral de câmeras por local, para trocar de câmera sem sair da tela
import { useState } from 'react';
import { inputClass } from '@/components/ui/Field';
import { useLocationNames } from '@/lib/hooks/useCameras';
import { cn } from '@/lib/utils/cn';
import { groupByPlace, matches } from '@/lib/utils/cameras';
import type { Camera } from '@/types';
import { STATUS } from './StatusBadge';
import { Thumb } from './Thumb';

interface CameraPanelProps {
  cameras: Camera[];
  selected?: string | null;
  onSelect: (camera: Camera) => void;
  className?: string;
}

export function CameraPanel({ cameras, selected, onSelect, className }: CameraPanelProps) {
  const [search, setSearch] = useState('');
  const places = useLocationNames();
  const groups = groupByPlace(cameras, places).map((g) => ({ ...g, found: g.cameras.filter((c) => matches(search, c.name, g.name)) })).filter((g) => g.found.length);

  return (
    <aside aria-label="Câmeras" className={cn('w-64 shrink-0 flex-col', className)}>
      <div className="pb-3">
        <input type="search" aria-label="Buscar câmera" placeholder="Buscar câmera ou local…" autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} className={inputClass} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {!groups.length && <p className="p-3 text-sm text-muted-foreground">Nenhuma câmera com esse nome.</p>}
        {groups.map((group) => (
          <section key={group.id} className="mb-5">
            <h2 className="flex justify-between gap-2 border-b border-foreground/80 pb-1.5 text-sm font-semibold">
              <span className="truncate">{group.name}</span>
              <span className="font-normal tabular-nums text-muted-foreground">{group.cameras.filter((c) => c.status === 'ONLINE').length}/{group.cameras.length} no ar</span>
            </h2>
            <ul className="divide-y">
              {group.found.map((camera) => (
                <li key={camera.id}>
                  <button type="button" aria-pressed={selected === camera.id} onClick={() => onSelect(camera)}
                    className={cn('flex w-full items-center gap-3 py-1.5 pr-2 text-left transition-colors focus-visible:ring-inset focus-visible:ring-offset-0', selected === camera.id ? 'bg-foreground pl-1.5 text-background' : 'hover:bg-raised')}>
                    <Thumb camera={camera} className="w-[4.5rem]" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{camera.name}</span>
{/* Só o que foge do normal ganha texto e cor */}
                      <span className={camera.status === 'ONLINE' ? 'sr-only' : cn('block text-xs font-medium', selected !== camera.id && STATUS[camera.status].text)}>{STATUS[camera.status].label}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </aside>
  );
}
