import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDays, differenceInCalendarDays, format, startOfDay } from 'date-fns';
import { Card, Page, PageHead, Seg } from '@/components/common/ui';
import { Gantt, type GRow } from '@/components/workflow/Gantt';
import { useTaskStore } from '@/stores/taskStore';
import { useUIStore } from '@/stores/uiStore';
import { useScheduleStore } from '@/stores/scheduleStore';
import { useWorkflowStore } from '@/stores/workflowStore';
import { buildAgenda, type AgendaItem } from '@/lib/agenda';
import { computeTimes, span, wfStart } from '@/lib/workflowLogic';
import { dayKey, parseDay, taskDay } from '@/lib/dates';
import { getPriorityColor } from '@/lib/priority';

export function TimelinePage() {
  const nav = useNavigate();
  const tasks = useTaskStore((s) => s.tasks);
  const { selectTask } = useUIStore();
  const meetings = useScheduleStore((s) => s.meetings);
  const workflows = useWorkflowStore((s) => s.workflows);
  const [tab, setTab] = useState<'gantt' | 'list'>('gantt');
  const [openIds, setOpenIds] = useState<string[]>([]);

  useEffect(() => { if (!useTaskStore.getState().tasks.length) useTaskStore.getState().fetchTasks(); }, []);

  const { rows, origin, unscheduled } = useMemo(() => {
    const today = startOfDay(new Date());
    const starts = workflows.map((w) => ({ w, s: wfStart(w, workflows) }));
    const times = starts.filter((x) => x.s).map((x) => (x.s as Date).getTime());
    const origin = new Date(Math.min(today.getTime(), ...times));
    const rows: GRow[] = [];
    const unscheduled: string[] = [];
    for (const { w, s } of starts) {
      if (!s) { unscheduled.push(w.name); continue; }
      const off = differenceInCalendarDays(s, origin);
      const dep = w.dependsOn.map((id) => workflows.find((x) => x.id === id)?.name).filter(Boolean).join(', ');
      rows.push({
        id: w.id, label: w.name, sub: dep ? `after ${dep}` : undefined, start: off, end: off + Math.max(1, span(w)),
        color: 'var(--color-primary)',
        onClick: () => setOpenIds((o) => (o.includes(w.id) ? o.filter((x) => x !== w.id) : [...o, w.id])),
      });
      if (openIds.includes(w.id)) {
        const t = computeTimes(w.nodes, w.edges);
        for (const n of w.nodes) {
          if (n.kind === 'start') continue;
          const r = t.get(n.id);
          if (!r) continue;
          const st = w.statuses.find((x) => x.id === n.status);
          rows.push({ id: w.id + n.id, label: n.title, start: off + r.start, end: off + r.end, color: st ? st.color : '#8A8A94', indent: true, milestone: r.end <= r.start });
        }
      }
    }
    const dl = tasks.filter((t) => t.dueDate && t.status !== 'done' && t.status !== 'archived')
      .map((t) => ({ t, off: differenceInCalendarDays(parseDay(taskDay(t.dueDate)), origin) }))
      .filter((x) => x.off >= 0 && x.off <= 180)
      .sort((a, b) => a.off - b.off).slice(0, 20);
    if (dl.length) {
      rows.push({ id: 'h-dl', label: 'Deadlines', start: 0, end: 0, color: 'transparent', header: true });
      dl.forEach(({ t, off }) => rows.push({ id: 't' + t.id, label: t.title, start: off, end: off, color: getPriorityColor(t.priority).color, milestone: true, onClick: () => selectTask(String(t.id)) }));
    }
    return { rows, origin, unscheduled };
  }, [workflows, tasks, openIds, selectTask]);

  const groups = useMemo(() => {
    const today = startOfDay(new Date());
    const items = buildAgenda(tasks, meetings, workflows, addDays(today, -60), addDays(today, 45));
    const t = dayKey(today);
    const late = items.filter((i) => i.kind === 'task' && i.overdue);
    const up = items.filter((i) => i.day >= t);
    const m: Record<string, AgendaItem[]> = {};
    up.forEach((i) => { (m[i.day] = m[i.day] || []).push(i); });
    return { late, days: Object.keys(m).sort().map((d) => ({ d, items: m[d] })) };
  }, [tasks, meetings, workflows]);

  const open = (i: AgendaItem) => {
    if (i.kind === 'task') selectTask(i.id);
    else if (i.kind === 'workflow') nav(`/workflows/${i.id}`);
    else nav('/schedule');
  };
  const Row = ({ i }: { i: AgendaItem }) => (
    <button onClick={() => open(i)} className="flex w-full items-center gap-3 py-2 text-left">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: i.color }} />
      <span className="min-w-0 flex-1 truncate text-[13.5px]" style={{ color: i.overdue ? 'var(--color-destructive)' : undefined }}>{i.title}</span>
      <span className="shrink-0 text-[11.5px]" style={{ color: 'var(--color-text-tertiary)' }}>{i.start ? i.start : i.kind}</span>
    </button>
  );

  return (
    <Page>
      <PageHead title="Timeline" sub="Workflows, meetings and deadlines" />
      <Seg id="tl-tabs" value={tab} onChange={setTab} options={[{ value: 'gantt', label: 'Gantt' }, { value: 'list', label: 'Timeline' }]} />
      {tab === 'gantt' ? (
        <div className="space-y-3">
          <p className="text-[12.5px]" style={{ color: 'var(--color-text-tertiary)' }}>Tap a workflow row to show its steps. Workflows with dependencies start after the ones they depend on.</p>
          <Gantt rows={rows} origin={origin} minDays={28} />
          {unscheduled.length > 0 && <p className="text-[12.5px]" style={{ color: 'var(--color-text-tertiary)' }}>Not scheduled: {unscheduled.join(', ')}. Set a start date in the workflow's Settings.</p>}
        </div>
      ) : (
        <div className="space-y-5">
          {groups.late.length > 0 && (
            <Card>
              <p className="mb-1 text-[12px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-destructive)' }}>Overdue</p>
              {groups.late.map((i) => <Row key={i.key} i={i} />)}
            </Card>
          )}
          {groups.days.length === 0 && <Card><p className="text-[13px]" style={{ color: 'var(--color-text-tertiary)' }}>Nothing planned in the next 45 days.</p></Card>}
          {groups.days.map(({ d, items }) => (
            <div key={d} className="space-y-1">
              <p className="px-1 text-[12px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-tertiary)' }}>{d === dayKey(new Date()) ? 'Today' : format(parseDay(d), 'EEE, MMM d')}</p>
              <Card className="!py-1.5">{items.map((i) => <Row key={i.key} i={i} />)}</Card>
            </div>
          ))}
        </div>
      )}
    </Page>
  );
}
