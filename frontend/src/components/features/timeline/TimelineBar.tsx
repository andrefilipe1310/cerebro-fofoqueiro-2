'use client';
// @path frontend/src/components/features/timeline/TimelineBar.tsx
// @owner frontend
// @responsibility Linha do tempo de um dia: clique, arraste ou use as setas para ir a um horário
import { useRef, useState } from 'react';
import { DayStrip } from './DayStrip';
import { formatHour, formatTime } from '@/lib/utils/date';
import type { Segment } from '@/types';

const HOUR = 3_600_000;
const TICKS: Record<number, number> = { 24: 3 * HOUR, 6: HOUR, 1: HOUR / 6 };

interface TimelineBarProps {
  day: [Date, Date];
  segments: Segment[];
  position: number | null;
  /** Quantas horas cabem na tela. */
  hours: 24 | 6 | 1;
  onSeek: (time: number) => void;
}

export function TimelineBar({ day, segments, position, hours, onSeek }: TimelineBarProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);

  const [dayStart, dayEnd] = [day[0].getTime(), day[1].getTime()];
  const span = Math.min(hours * HOUR, dayEnd - dayStart);
  const focus = position ?? (segments.length ? Date.parse(segments[segments.length - 1].end) : dayStart);
  // Anda de meia em meia janela, para a linha não deslizar sob o cursor a cada segundo
  const slide = Math.floor((focus - dayStart) / (span / 2)) * (span / 2) - span / 4;
  const from = Math.min(Math.max(dayStart + slide, dayStart), dayEnd - span);
  const to = from + span;

  const percent = (time: number) => ((time - from) / span) * 100;
  const timeAt = (clientX: number) => {
    const box = barRef.current!.getBoundingClientRect();
    return from + Math.min(Math.max((clientX - box.left) / box.width, 0), 1) * span;
  };

  const step = TICKS[hours];
  const marks: number[] = [];
  for (let t = dayStart + step; t < dayEnd; t += step) {
    // Longe das pontas, onde o texto sairia da tela
    if (t > from + span * 0.02 && t < to - span * 0.02) marks.push(t);
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    const jump = { ArrowLeft: -10_000, ArrowRight: 10_000, PageDown: -600_000, PageUp: 600_000 }[event.key];
    if (!jump) return;
    event.preventDefault();
    onSeek(Math.min(Math.max(focus + jump, dayStart), dayEnd));
  };

  return (
    <div className="select-none">
      <div
        ref={barRef}
        role="slider"
        tabIndex={0}
        aria-label="Horário da gravação"
        aria-valuemin={0}
        aria-valuemax={Math.round((dayEnd - dayStart) / 1000)}
        aria-valuenow={Math.round((focus - dayStart) / 1000)}
        aria-valuetext={formatTime(new Date(focus))}
        className="relative touch-none cursor-pointer rounded-sm"
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          setHover(timeAt(e.clientX));
        }}
        onPointerMove={(e) => setHover(timeAt(e.clientX))}
        onPointerUp={(e) => {
          if (dragging) onSeek(timeAt(e.clientX));
          setDragging(false);
          if (e.pointerType !== 'mouse') setHover(null);
        }}
        onPointerCancel={() => {
          setDragging(false);
          setHover(null);
        }}
        onPointerLeave={() => !dragging && setHover(null)}
      >
        <DayStrip from={new Date(from)} to={new Date(to)} segments={segments} className="h-12" />
        {position != null && position >= from && position <= to && (
          <span aria-hidden className="absolute -inset-y-1.5 w-0.5 -translate-x-1/2 rounded bg-foreground ring-2 ring-background" style={{ left: `${percent(position)}%` }} />
        )}
        {hover != null && (
          <span aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-foreground/60" style={{ left: `${percent(hover)}%` }}>
            <span className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded bg-raised px-2 py-1 font-mono text-xs ring-1 ring-input">{formatTime(new Date(hover))}</span>
          </span>
        )}
      </div>
      <div aria-hidden className="relative mt-2 h-4 font-mono text-xs text-muted-foreground">
        {marks.map((mark) => <span key={mark} className="absolute -translate-x-1/2" style={{ left: `${percent(mark)}%` }}>{formatHour(new Date(mark))}</span>)}
      </div>
    </div>
  );
}
