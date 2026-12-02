import type { Task } from '@workflow/shared';
import { getPriorityColor } from '@/lib/priority';
import { dayKey, occurrences, taskDay } from '@/lib/dates';
import { wfStart, type Workflow } from '@/lib/workflowLogic';
import type { Meeting } from '@/stores/scheduleStore';

export interface AgendaItem {
  key: string; id: string; kind: 'task' | 'meeting' | 'workflow'; title: string; day: string;
  start?: string; end?: string; color: string; done?: boolean; overdue?: boolean;
}

export function buildAgenda(tasks: Task[], meetings: Meeting[], workflows: Workflow[], from: Date, to: Date): AgendaItem[] {
  const today = dayKey(new Date());
  const f = dayKey(from);
  const t = dayKey(to);
  const out: AgendaItem[] = [];
  for (const k of tasks) {
    const day = taskDay(k.dueDate);
    if (!day || day < f || day > t || k.status === 'archived') continue;
    const done = k.status === 'done';
    out.push({
      key: `task:${k.id}:${day}`, id: String(k.id), kind: 'task', title: k.title, day,
      color: getPriorityColor(k.priority).color, done, overdue: !done && day < today,
    });
  }
  for (const m of meetings) {
    for (const day of occurrences(m.date, m.rec, from, to)) {
      out.push({
        key: `meeting:${m.id}:${day}`, id: m.id, kind: 'meeting', title: m.title, day,
        start: m.start, end: m.end, color: 'var(--color-info)',
      });
    }
  }
  for (const w of workflows) {
    const sd = wfStart(w, workflows);
    if (!sd) continue;
    for (const day of occurrences(dayKey(sd), w.schedule, from, to)) {
      out.push({ key: `workflow:${w.id}:${day}`, id: w.id, kind: 'workflow', title: w.name, day, color: 'var(--color-primary)' });
    }
  }
  return out.sort((a, b) =>
    a.day === b.day ? (a.start || '99').localeCompare(b.start || '99') : a.day.localeCompare(b.day));
}
