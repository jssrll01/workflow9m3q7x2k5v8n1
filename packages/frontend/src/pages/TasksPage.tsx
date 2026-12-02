import { useEffect, useMemo, lazy, Suspense } from 'react';
import { motion } from 'motion/react';
import { List, Kanban, CalendarDays } from 'lucide-react';
import { TaskStatus } from '@workflow/shared';
import { useTaskStore } from '@/stores/taskStore';
import { useUIStore } from '@/stores/uiStore';
import { ListView } from '@/components/views/ListView';

const KanbanView = lazy(() => import('@/components/views/KanbanView').then((m) => ({ default: m.KanbanView })));
const CalendarView = lazy(() => import('@/components/views/CalendarView').then((m) => ({ default: m.CalendarView })));

const VIEWS = [
  { mode: 'list' as const, icon: List, label: 'List' },
  { mode: 'kanban' as const, icon: Kanban, label: 'Board' },
  { mode: 'calendar' as const, icon: CalendarDays, label: 'Calendar' },
];

function ViewSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="skeleton h-[56px] w-full rounded-xl" style={{ opacity: 1 - i * 0.14 }} />
      ))}
    </div>
  );
}

function ViewSwitcher() {
  const { activeView, setActiveView } = useUIStore();
  return (
    <div
      className="inline-flex rounded-xl p-1"
      style={{ background: 'var(--color-surface-raised)' }}
      role="tablist"
      aria-label="View"
    >
      {VIEWS.map(({ mode, icon: Icon, label }) => {
        const active = activeView === mode;
        return (
          <button
            key={mode}
            role="tab"
            aria-selected={active}
            onClick={() => setActiveView(mode)}
            className="relative flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium"
            style={{
              color: active ? 'var(--color-text-primary)' : 'var(--color-text-tertiary)',
              transition: 'color 150ms',
            }}
          >
            {active && (
              <motion.span
                layoutId="view-switcher-pill"
                transition={{ type: 'spring', stiffness: 520, damping: 40 }}
                className="absolute inset-0 rounded-lg"
                style={{ background: 'var(--color-surface)', boxShadow: 'var(--shadow-sm)' }}
              />
            )}
            <Icon className="relative h-3.5 w-3.5" />
            <span className="relative">{label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function TasksPage() {
  const { tasks, filters, fetchTasks, fetchTags, isLoading } = useTaskStore();
  const { activeView } = useUIStore();

  useEffect(() => {
    fetchTasks();
    fetchTags();
  }, [fetchTasks, fetchTags]);

  const filteredTasks = useMemo(() => {
    let result = [...tasks];
    if (filters.status?.length) result = result.filter((t) => filters.status!.includes(t.status));
    if (filters.priority?.length) result = result.filter((t) => filters.priority!.includes(t.priority));
    if (filters.tagIds?.length) {
      result = result.filter((t) => t.tags.some((tag) => filters.tagIds!.includes(tag.id)));
    }
    if (filters.search) {
      const s = filters.search.toLowerCase();
      result = result.filter(
        (t) => t.title.toLowerCase().includes(s) || t.description.toLowerCase().includes(s),
      );
    }
    if (filters.dueDateFrom) result = result.filter((t) => t.dueDate && t.dueDate >= filters.dueDateFrom!);
    if (filters.dueDateTo) result = result.filter((t) => t.dueDate && t.dueDate <= filters.dueDateTo!);
    return result;
  }, [tasks, filters]);

  const doneCount = tasks.filter((t) => t.status === TaskStatus.DONE).length;
  const openCount = tasks.length - doneCount;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 pb-28 pt-6 sm:px-8 sm:pt-10 lg:pb-10">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 style={{ fontSize: 30, fontWeight: 600, letterSpacing: '-0.025em', lineHeight: 1.15 }}>Inbox</h1>
          <p className="text-[14px]" style={{ color: 'var(--color-text-tertiary)' }}>
            {openCount} open · {doneCount} done
          </p>
        </div>
        <ViewSwitcher />
      </div>

      <Suspense fallback={<ViewSkeleton />}>
        {activeView === 'list' && <ListView tasks={filteredTasks} isLoading={isLoading} />}
        {activeView === 'kanban' && (isLoading ? <ViewSkeleton /> : <KanbanView tasks={filteredTasks} />)}
        {activeView === 'calendar' && (isLoading ? <ViewSkeleton /> : <CalendarView tasks={filteredTasks} />)}
      </Suspense>
    </div>
  );
}
