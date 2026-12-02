import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { startOfDay } from 'date-fns';
import { useNotifyStore, type Notice } from '@/stores/notifyStore';
import { useTaskStore } from '@/stores/taskStore';
import { useScheduleStore } from '@/stores/scheduleStore';
import { useWorkflowStore } from '@/stores/workflowStore';
import { dayKey, occurrences, taskDay, toMin } from '@/lib/dates';
import { wfStart } from '@/lib/workflowLogic';

function runReminders() {
  const now = new Date();
  const today = dayKey(now);
  const mins = now.getHours() * 60 + now.getMinutes();
  const push = useNotifyStore.getState().push;
  push({ title: 'Welcome to reminders', body: 'Reminders appear here while the app is open.', kind: 'info', href: '/notifications' }, 'welcome');

  for (const m of useScheduleStore.getState().meetings) {
    if (m.reminder < 0) continue;
    if (!occurrences(m.date, m.rec, startOfDay(now), startOfDay(now)).length) continue;
    const diff = toMin(m.start) - mins;
    if (diff <= m.reminder && diff >= -5) {
      push({ title: m.title, body: diff > 0 ? `Starts in ${diff} min` : 'Starting now', kind: 'reminder', href: '/schedule' }, `meet:${m.id}:${today}`);
    }
  }

  const open = useTaskStore.getState().tasks.filter((t) => t.status !== 'done' && t.status !== 'archived' && t.dueDate);
  const due = open.filter((t) => taskDay(t.dueDate) === today).length;
  const late = open.filter((t) => taskDay(t.dueDate) < today).length;
  if (due) push({ title: `${due} task${due > 1 ? 's' : ''} due today`, body: 'Plan them in your schedule', kind: 'reminder', href: '/schedule' }, `due:${today}`);
  if (late) push({ title: `${late} overdue task${late > 1 ? 's' : ''}`, body: 'Reschedule or finish them', kind: 'reminder', href: '/schedule' }, `late:${today}`);

  const wfs = useWorkflowStore.getState().workflows;
  for (const w of wfs) {
    const sd = wfStart(w, wfs);
    if (!sd) continue;
    if (occurrences(dayKey(sd), w.schedule, startOfDay(now), startOfDay(now)).length) {
      push({ title: `Workflow starts today`, body: w.name, kind: 'workflow', href: `/workflows/${w.id}` }, `wf:${w.id}:${today}`);
    }
  }
}

export function NotificationHost() {
  const items = useNotifyStore((s) => s.items);
  const nav = useNavigate();
  const [toast, setToast] = useState<Notice | null>(null);
  const lastId = useRef<string | null>(items[0]?.id ?? null);

  useEffect(() => {
    if (!useTaskStore.getState().tasks.length) useTaskStore.getState().fetchTasks();
    runReminders();
    const iv = setInterval(runReminders, 30000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    const top = items[0];
    if (top && top.id !== lastId.current) {
      lastId.current = top.id;
      setToast(top);
      const t = setTimeout(() => setToast(null), 4500);
      return () => clearTimeout(t);
    }
  }, [items]);

  return (
    <AnimatePresence>
      {toast && (
        <motion.button
          key={toast.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => { useNotifyStore.getState().markRead(toast.id); setToast(null); if (toast.href) nav(toast.href); }}
          className="fixed bottom-[88px] left-1/2 z-50 w-[calc(100%-32px)] max-w-sm -translate-x-1/2 rounded-2xl px-4 py-3 text-left lg:bottom-6"
          style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-lg)' }}
        >
          <p className="text-[13.5px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>{toast.title}</p>
          <p className="text-[12.5px]" style={{ color: 'var(--color-text-tertiary)' }}>{toast.body}</p>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
