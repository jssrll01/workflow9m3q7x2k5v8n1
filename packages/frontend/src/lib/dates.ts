import { addDays, addMonths, addWeeks, format } from 'date-fns';

export const dayKey = (d: Date) => format(d, 'yyyy-MM-dd');
export const parseDay = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const taskDay = (iso?: string | null) => (iso ? iso.split('T')[0] : '');
export const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
export const fromMin = (n: number) => {
  const v = Math.max(0, Math.min(1439, n));
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
};

export interface RecLike { type: string; interval: number; until: string }

export function occurrences(startKey: string, rec: RecLike, from: Date, to: Date): string[] {
  if (!startKey) return [];
  const out: string[] = [];
  const s = parseDay(startKey);
  const until = rec.until ? parseDay(rec.until).getTime() : null;
  const step = Math.max(1, rec.interval || 1);
  let cur = s;
  for (let i = 0; i < 2000; i++) {
    if (cur.getTime() > to.getTime()) break;
    if (until !== null && cur.getTime() > until) break;
    if (cur.getTime() >= from.getTime()) out.push(dayKey(cur));
    if (rec.type === 'none') break;
    const n = step * (i + 1);
    cur = rec.type === 'daily' ? addDays(s, n) : rec.type === 'weekly' ? addWeeks(s, n) : addMonths(s, n);
  }
  return out;
}
