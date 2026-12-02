import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { NotifBell } from '@/components/notify/NotifBell';

export const inputCls =
  'h-10 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-[14px] text-[var(--color-text-primary)] outline-none transition-colors focus:border-[var(--color-border-focus)]';

export function Page({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-28 pt-6 sm:px-8 sm:pt-10 lg:pb-10">{children}</div>;
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-1">
        <h1 style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-0.025em', lineHeight: 1.15 }}>{title}</h1>
        {sub && <p className="text-[14px]" style={{ color: 'var(--color-text-tertiary)' }}>{sub}</p>}
      </div>
      <div className="flex items-center gap-2">
        {children}
        <NotifBell />
      </div>
    </div>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4 sm:p-5 ${className}`}>
      {children}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[12px] font-medium" style={{ color: 'var(--color-text-tertiary)' }}>{label}</span>
      {children}
    </label>
  );
}

export function Seg<T extends string>({ value, onChange, options, id }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; id: string;
}) {
  return (
    <div className="inline-flex max-w-full overflow-x-auto rounded-xl p-1" style={{ background: 'var(--color-surface-raised)' }} role="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className="relative h-8 shrink-0 rounded-lg px-3 text-[13px] font-medium"
            style={{ color: active ? 'var(--color-text-primary)' : 'var(--color-text-tertiary)', transition: 'color 150ms' }}
          >
            {active && (
              <motion.span
                layoutId={id}
                transition={{ type: 'spring', stiffness: 520, damping: 40 }}
                className="absolute inset-0 rounded-lg"
                style={{ background: 'var(--color-surface)', boxShadow: 'var(--shadow-sm)' }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
