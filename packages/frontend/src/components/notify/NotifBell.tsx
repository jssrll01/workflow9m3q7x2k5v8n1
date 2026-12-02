import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useNotifyStore } from '@/stores/notifyStore';

export function NotifBell() {
  const unread = useNotifyStore((s) => s.items.filter((i) => !i.read).length);
  return (
    <Link
      to="/notifications"
      aria-label="Notifications"
      className="relative flex h-9 w-9 items-center justify-center rounded-lg"
      style={{ color: 'var(--color-text-secondary)', background: 'var(--color-surface-raised)' }}
    >
      <Bell className="h-4 w-4" />
      {unread > 0 && (
        <span
          className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold"
          style={{ background: 'var(--color-primary)', color: 'var(--color-primary-foreground)' }}
        >
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </Link>
  );
}
