import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { Inbox, LayoutDashboard, Settings, GitBranch, CalendarRange } from 'lucide-react';

const spring = { type: 'spring', stiffness: 520, damping: 40 } as const;

function Tab({ to, icon: Icon, label }: { to: string; icon: typeof Inbox; label: string }) {
  const { pathname } = useLocation();
  const active = to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(to + '/');
  const color = active ? 'var(--color-primary)' : 'var(--color-text-tertiary)';
  return (
    <Link to={to} aria-current={active ? 'page' : undefined} className="relative flex flex-1 flex-col items-center justify-center gap-0.5 pt-2">
      {active && (
        <motion.span layoutId="mobile-nav-bar" transition={spring} className="absolute top-0 h-[3px] w-8 rounded-b-full" style={{ background: 'var(--color-primary)' }} />
      )}
      <div className="relative flex h-8 w-14 items-center justify-center">
        {active && (
          <motion.span layoutId="mobile-nav-pill" transition={spring} className="absolute inset-0 rounded-full" style={{ background: 'var(--color-primary-muted)' }} />
        )}
        <Icon className="relative h-5 w-5" style={{ color, transition: 'color 150ms' }} />
      </div>
      <span className="text-[11px]" style={{ color, fontWeight: active ? 600 : 500, transition: 'color 150ms' }}>{label}</span>
    </Link>
  );
}

export function MobileNav(_props: Record<string, unknown>) {
  return (
    <nav
      aria-label="Primary"
      className="lg:hidden fixed inset-x-0 bottom-0 z-40 flex items-stretch"
      style={{
        height: 'calc(var(--bottom-nav-height, 68px) + env(safe-area-inset-bottom, 0px))',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        background: 'var(--color-surface)',
        borderTop: '1px solid var(--color-border-subtle)',
      }}
    >
      <Tab to="/" icon={Inbox} label="Inbox" />
      <Tab to="/planner" icon={LayoutDashboard} label="Today" />
      <Tab to="/workflows" icon={GitBranch} label="Flows" />
      <Tab to="/schedule" icon={CalendarRange} label="Schedule" />
      <Tab to="/settings" icon={Settings} label="Settings" />
    </nav>
  );
}

export default MobileNav;
