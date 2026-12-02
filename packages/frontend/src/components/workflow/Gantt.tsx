import { addDays, differenceInCalendarDays, format } from 'date-fns';

export interface GRow {
  id: string; label: string; sub?: string; start: number; end: number; color: string;
  milestone?: boolean; indent?: boolean; header?: boolean; onClick?: () => void;
}

const DAY = 30;
const LABEL = 136;

export function Gantt({ rows, origin, minDays = 21 }: { rows: GRow[]; origin: Date; minDays?: number }) {
  const total = Math.max(minDays, Math.ceil(Math.max(0, ...rows.map((r) => r.end))) + 3);
  const todayOff = differenceInCalendarDays(new Date(), origin);
  const days = Array.from({ length: total }, (_, i) => addDays(origin, i));
  const grid = `repeating-linear-gradient(90deg, transparent 0 ${DAY - 1}px, var(--color-border-subtle) ${DAY - 1}px ${DAY}px)`;

  return (
    <div className="overflow-x-auto rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
      <div style={{ width: LABEL + total * DAY, minWidth: '100%' }}>
        <div className="flex">
          <div className="sticky left-0 z-20 shrink-0 bg-[var(--color-surface)]" style={{ width: LABEL }} />
          {days.map((d, i) => {
            const wk = d.getDay() === 0 || d.getDay() === 6;
            return (
              <div key={i} className="shrink-0 py-1.5 text-center" style={{ width: DAY, background: wk ? 'var(--color-surface-raised)' : undefined }}>
                <div className="text-[9.5px]" style={{ color: 'var(--color-text-tertiary)' }}>{d.getDate() === 1 || i === 0 ? format(d, 'MMM') : format(d, 'EEEEE')}</div>
                <div className="text-[11px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>{format(d, 'd')}</div>
              </div>
            );
          })}
        </div>
        {rows.map((r) => (
          <div key={r.id} className="flex h-10 items-center border-t border-[var(--color-border-subtle)]">
            <div
              onClick={r.onClick}
              className="sticky left-0 z-10 flex shrink-0 flex-col justify-center overflow-hidden bg-[var(--color-surface)] pr-2"
              style={{ width: LABEL, paddingLeft: r.indent ? 22 : 12, cursor: r.onClick ? 'pointer' : 'default', height: '100%' }}
            >
              <span className={`truncate ${r.header ? 'text-[10.5px] uppercase tracking-wider' : 'text-[12.5px]'}`} style={{ color: r.header ? 'var(--color-text-tertiary)' : 'var(--color-text-primary)', fontWeight: r.header ? 600 : 500 }}>{r.label}</span>
              {r.sub && <span className="truncate text-[10px]" style={{ color: 'var(--color-text-tertiary)' }}>{r.sub}</span>}
            </div>
            <div className="relative h-full" style={{ width: total * DAY, backgroundImage: grid }}>
              {todayOff >= 0 && todayOff < total && (
                <div className="absolute bottom-0 top-0 w-px" style={{ left: todayOff * DAY + DAY / 2, background: 'var(--color-primary)', opacity: 0.5 }} />
              )}
              {!r.header && (r.milestone || r.end <= r.start ? (
                <div className="absolute rotate-45" style={{ left: r.start * DAY + DAY / 2 - 6, top: 14, width: 12, height: 12, background: r.color, borderRadius: 2 }} />
              ) : (
                <div className="absolute rounded-md" style={{ left: r.start * DAY + 2, width: Math.max(10, (r.end - r.start) * DAY - 4), top: 10, height: 20, background: r.color, opacity: 0.9 }} />
              ))}
            </div>
          </div>
        ))}
        {rows.length === 0 && <p className="p-6 text-center text-[13px]" style={{ color: 'var(--color-text-tertiary)' }}>Nothing to show yet.</p>}
      </div>
    </div>
  );
}
