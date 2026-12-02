import { useNavigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Card, Page } from '@/components/common/ui';
import { useNotifyStore } from '@/stores/notifyStore';

export function NotificationsPage() {
  const nav = useNavigate();
  const { items, markRead, markAllRead, clear } = useNotifyStore();
  return (
    <Page>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-0.025em', lineHeight: 1.15 }}>Notifications</h1>
          <p className="text-[14px]" style={{ color: 'var(--color-text-tertiary)' }}>Reminders appear here while the app is open.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={markAllRead}>Mark all read</Button>
          <Button variant="ghost" size="sm" onClick={clear}>Clear</Button>
        </div>
      </div>
      {items.length === 0 && <Card><p className="text-[13px]" style={{ color: 'var(--color-text-tertiary)' }}>You are all caught up.</p></Card>}
      <div className="space-y-2">
        {items.map((n) => (
          <button
            key={n.id}
            onClick={() => { markRead(n.id); if (n.href) nav(n.href); }}
            className="flex w-full items-start gap-3 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4 text-left"
          >
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: n.read ? 'transparent' : 'var(--color-primary)' }} />
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-medium">{n.title}</span>
              <span className="block text-[12.5px]" style={{ color: 'var(--color-text-tertiary)' }}>{n.body}</span>
            </span>
            <span className="shrink-0 text-[11.5px]" style={{ color: 'var(--color-text-tertiary)' }}>{format(parseISO(n.at), 'MMM d, HH:mm')}</span>
          </button>
        ))}
      </div>
    </Page>
  );
}
