// @path frontend/src/components/features/timeline/DayStrip.tsx
// @owner frontend
// @responsibility Faixa de um período mostrando o que foi gravado e o que falta
import { cn } from '@/lib/utils/cn';
import type { Segment } from '@/types';

interface DayStripProps {
  from: Date;
  to: Date;
  segments: Segment[];
  className?: string;
}

export function DayStrip({ from, to, segments, className }: DayStripProps) {
  const start = from.getTime();
  const span = to.getTime() - start;
  const percent = (time: number) => ((Math.min(Math.max(time, start), start + span) - start) / span) * 100;
  return (
    <div aria-hidden className={cn('bg-gap relative h-6 overflow-hidden rounded-sm border', className)}>
      {segments.map((segment) => {
        const left = percent(Date.parse(segment.start));
        return (
          <span
            key={segment.start}
            className="absolute inset-y-0 min-w-px bg-primary/80"
            style={{ left: `${left}%`, width: `${percent(Date.parse(segment.end)) - left}%` }}
          />
        );
      })}
    </div>
  );
}
