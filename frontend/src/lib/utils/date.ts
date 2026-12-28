// @path frontend/src/lib/utils/date.ts
// @owner frontend
// @responsibility Datas, horas e durações em português, no fuso de quem vê
import { formatDistanceToNowStrict } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('pt-BR', options);
  return (value: string | Date) => formatter.format(typeof value === 'string' ? new Date(value) : value);
};

export const formatTime = format({ hour: '2-digit', minute: '2-digit', second: '2-digit' });
export const formatHour = format({ hour: '2-digit', minute: '2-digit' });
export const formatDay = format({ weekday: 'long', day: 'numeric', month: 'long' });
export const formatShortDay = format({ weekday: 'short', day: '2-digit', month: 'short' });
export const formatDateTime = format({ day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });

export const formatRelative = (iso: string) => formatDistanceToNowStrict(new Date(iso), { addSuffix: true, locale: ptBR });

/** "3 h 12 min", "4 min" ou "35 s". */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)} h ${rest} min` : `${minutes / 60} h`;
}

/** Data local como AAAA-MM-DD, o formato do campo de data. */
export function toDateInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Meia-noite local do dia e do dia seguinte. */
export function dayBounds(dateInput: string): [Date, Date] {
  const [year, month, day] = dateInput.split('-').map(Number);
  return [new Date(year, month - 1, day), new Date(year, month - 1, day + 1)];
}
