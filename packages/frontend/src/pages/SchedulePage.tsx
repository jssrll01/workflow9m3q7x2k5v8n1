import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
} from '@dnd-kit/core';
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core';
import {
  addDays, addMonths, differenceInCalendarDays, eachDayOfInterval, endOfMonth, endOfWeek, format,
  isSameMonth, startOfDay, startOfMonth, startOfWeek,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Download, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, Field, inputCls, Page, PageHead, Seg } from '@/components/common/ui';
import { useTaskStore } from '@/stores/taskStore';
import { useUIStore } from '@/stores/uiStore';
import { useScheduleStore, type Meeting } from '@/stores/scheduleStore';
import { useWorkflowStore } from '@/stores/workflowStore';
import { buildAgenda, type AgendaItem } from '@/lib/agenda';
import { buildIcs, downloadIcs } from '@/lib/ics';
import { dayKey, fromMin, parseDay, taskDay, toMin } from '@/lib/dates';
import type { RecType } from '@/lib/workflowLogic';

type Mode = 'day' | 'week' | 'month' | 'deadlines';
const MODES: { value: Mode; label: string }[] = [
  { value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'deadlines', label: 'Deadlines' },
];
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = Array.from({ length: 17 }, (_, i) => i + 6);

function Chip({ item, onOpen, compact }: { item: AgendaItem; onOpen: (i: AgendaItem) => void; compact?: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: item.key, disabled: item.kind === 'workflow' });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={() => onOpen(item)}
      className={`cursor-pointer select-none truncate rounded-md px-1.5 py-1 ${compact ? 'text-[10.5px]' : 'text-[12.5px]'}`}
      style={{
        background: 'var(--color-surface-raised)', borderLeft: `3px solid ${item.color}`,
        color: item.overdue ? 'var(--color-destructive)' : 'var(--color-text-primary)',
        textDecoration: item.done ? 'line-through' : 'none', opacity: isDragging ? 0.35 : item.done ? 0.6 : 1,
      }}
    >
      {item.start && !compact && <span className="mr-1 opacity-60">{item.start}</span>}
      {item.title}
    </div>
  );
}

function DropCell({ id, className, children }: { id: string; className?: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return <div ref={setNodeRef} className={className} style={{ background: isOver ? 'var(--color-primary-muted)' : undefined, transition: 'background 120ms' }}>{children}</div>;
}

function MonthGrid({ days, cursor, byDay, onOpen, onDay, tasksOnly }: {
  days: Date[]; cursor: Date; byDay: Record<string, AgendaItem[]>; onOpen: (i: AgendaItem) => void; onDay: (d: Date) => void; tasksOnly?: boolean;
}) {
  const today = dayKey(new Date());
  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
      <div className="grid grid-cols-7">
        {WEEK.map((d) => <div key={d} className="py-2 text-center text-[11px] font-medium" style={{ color: 'var(--color-text-tertiary)' }}>{d}</div>)}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d) => {
          const k = dayKey(d);
          const items = (byDay[k] || []).filter((i) => !tasksOnly || i.kind === 'task');
          const inM = isSameMonth(d, cursor);
          const isToday = k === today;
          return (
            <DropCell key={k} id={`day:${k}`} className="min-h-[88px] space-y-1 border-l border-t border-[var(--color-border-subtle)] p-1">
              <button
                onClick={() => onDay(d)}
                className="flex h-6 w-6 items-center justify-center rounded-full text-[11.5px] font-medium"
                style={{ background: isToday ? 'var(--color-primary)' : 'transparent', color: isToday ? 'var(--color-primary-foreground)' : inM ? 'var(--color-text-primary)' : 'var(--color-text-disabled)' }}
              >
                {format(d, 'd')}
              </button>
              {items.slice(0, 3).map((i) => <Chip key={i.key} item={i} onOpen={onOpen} compact />)}
              {items.length > 3 && <button onClick={() => onDay(d)} className="text-[10px]" style={{ color: 'var(--color-text-tertiary)' }}>+{items.length - 3} more</button>}
            </DropCell>
          );
        })}
      </div>
    </div>
  );
}

export function SchedulePage() {
  const nav = useNavigate();
  const { tasks, updateTask } = useTaskStore();
  const { selectTask } = useUIStore();
  const { meetings, add, update, remove } = useScheduleStore();
  const workflows = useWorkflowStore((s) => s.workflows);
  const [mode, setMode] = useState<Mode>('week');
  const [cursor, setCursor] = useState(() => startOfDay(new Date()));
  const [editing, setEditing] = useState<Meeting | null>(null);
  const [active, setActive] = useState<AgendaItem | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  );

  useEffect(() => { if (!useTaskStore.getState().tasks.length) useTaskStore.getState().fetchTasks(); }, []);

  const { from, to } = useMemo(() => {
    if (mode === 'day') return { from: cursor, to: cursor };
    if (mode === 'week') return { from: startOfWeek(cursor, { weekStartsOn: 1 }), to: startOfDay(endOfWeek(cursor, { weekStartsOn: 1 })) };
    return { from: startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 }), to: startOfDay(endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 })) };
  }, [mode, cursor]);
  const days = useMemo(() => eachDayOfInterval({ start: from, end: to }), [from, to]);
  const agenda = useMemo(() => buildAgenda(tasks, meetings, workflows, from, to), [tasks, meetings, workflows, from, to]);
  const byDay = useMemo(() => {
    const m: Record<string, AgendaItem[]> = {};
    agenda.forEach((i) => { (m[i.day] = m[i.day] || []).push(i); });
    return m;
  }, [agenda]);

  const step = (dir: 1 | -1) => setCursor((c) => (mode === 'day' ? addDays(c, dir) : mode === 'week' ? addDays(c, 7 * dir) : addMonths(c, dir)));
  const label = mode === 'day' ? format(cursor, 'EEEE, MMM d') : mode === 'week' ? `${format(from, 'MMM d')} – ${format(to, 'MMM d')}` : format(cursor, 'MMMM yyyy');
  const goDay = (d: Date) => { setCursor(startOfDay(d)); setMode('day'); };

  const open = (i: AgendaItem) => {
    if (i.kind === 'task') selectTask(i.id);
    else if (i.kind === 'workflow') nav(`/workflows/${i.id}`);
    else { const m = meetings.find((x) => x.id === i.id); if (m) setEditing({ ...m, rec: { ...m.rec } }); }
  };

  const onDragEnd = (e: DragEndEvent) => {
    setActive(null);
    const over = e.over ? String(e.over.id) : '';
    const [kind, id, day] = String(e.active.id).split(':');
    let newDay = '';
    let hour: string | undefined;
    if (over.startsWith('day:')) newDay = over.slice(4);
    else if (over.startsWith('slot:')) { const p = over.split(':'); newDay = p[1]; hour = p[2]; }
    else return;
    if (kind === 'task') {
      const t = tasks.find((x) => String(x.id) === id);
      if (!t) return;
      const time = t.dueDate && t.dueDate.includes('T') ? t.dueDate.split('T')[1] : '12:00:00.000Z';
      updateTask(t.id, { dueDate: `${newDay}T${time}` });
    } else if (kind === 'meeting') {
      const m = meetings.find((x) => x.id === id);
      if (!m) return;
      const diff = differenceInCalendarDays(parseDay(newDay), parseDay(day));
      const p: Partial<Meeting> = { date: dayKey(addDays(parseDay(m.date), diff)) };
      if (hour) {
        const dur = toMin(m.end) - toMin(m.start);
        p.start = fromMin(Number(hour) * 60);
        p.end = fromMin(Number(hour) * 60 + dur);
      }
      update(m.id, p);
    }
  };

  const newMeeting = () => setEditing({ id: '', title: '', date: dayKey(cursor), start: '09:00', end: '10:00', notes: '', rec: { type: 'none', interval: 1, until: '' }, reminder: 10 });
  const setD = (p: Partial<Meeting>) => setEditing((e) => (e ? { ...e, ...p } : e));
  const save = () => {
    if (!editing || !editing.title.trim()) return;
    const m: Meeting = { ...editing, title: editing.title.trim() };
    if (toMin(m.end) <= toMin(m.start)) m.end = fromMin(toMin(m.start) + 30);
    if (m.id) update(m.id, m);
    else add(m);
    setEditing(null);
  };

  const deadlines = useMemo(
    () => tasks.filter((t) => t.dueDate && t.status !== 'done' && t.status !== 'archived')
      .sort((a, b) => taskDay(a.dueDate).localeCompare(taskDay(b.dueDate))).slice(0, 12),
    [tasks],
  );
  const dayItems = byDay[dayKey(cursor)] || [];
  const allDay = dayItems.filter((i) => i.kind !== 'meeting');
  const timed = dayItems.filter((i) => i.kind === 'meeting');

  return (
    <Page>
      <PageHead title="Schedule" sub={label}>
        <Link to="/timeline" className="flex h-9 items-center rounded-lg px-3 text-[13px] font-medium" style={{ background: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' }}>Timeline</Link>
        <Button variant="outline" size="sm" onClick={() => downloadIcs(buildIcs(tasks, meetings, workflows))}><Download className="h-3.5 w-3.5" /> .ics</Button>
        <Button size="sm" onClick={newMeeting}><Plus className="h-4 w-4" /> Meeting</Button>
      </PageHead>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Seg id="sched-mode" value={mode} onChange={setMode} options={MODES} />
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" onClick={() => step(-1)} aria-label="Previous"><ChevronLeft className="h-4 w-4" /></Button>
          <Button variant="outline" size="sm" onClick={() => setCursor(startOfDay(new Date()))}>Today</Button>
          <Button variant="outline" size="icon" onClick={() => step(1)} aria-label="Next"><ChevronRight className="h-4 w-4" /></Button>
        </div>
      </div>

      {editing && (
        <Card className="space-y-3">
          <Field label="Title"><input autoFocus className={inputCls} value={editing.title} onChange={(e) => setD({ title: e.target.value })} placeholder="Meeting title" /></Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Date"><input type="date" className={inputCls} value={editing.date} onChange={(e) => setD({ date: e.target.value })} /></Field>
            <Field label="Start"><input type="time" className={inputCls} value={editing.start} onChange={(e) => setD({ start: e.target.value })} /></Field>
            <Field label="End"><input type="time" className={inputCls} value={editing.end} onChange={(e) => setD({ end: e.target.value })} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Repeat">
              <select className={inputCls} value={editing.rec.type} onChange={(e) => setD({ rec: { ...editing.rec, type: e.target.value as RecType } })}>
                <option value="none">Does not repeat</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
              </select>
            </Field>
            <Field label="Reminder">
              <select className={inputCls} value={editing.reminder} onChange={(e) => setD({ reminder: Number(e.target.value) })}>
                <option value={-1}>None</option><option value={0}>At start</option><option value={5}>5 min before</option><option value={10}>10 min before</option><option value={30}>30 min before</option><option value={60}>1 hour before</option>
              </select>
            </Field>
          </div>
          {editing.rec.type !== 'none' && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Every"><input type="number" min={1} className={inputCls} value={editing.rec.interval} onChange={(e) => setD({ rec: { ...editing.rec, interval: Math.max(1, Number(e.target.value) || 1) } })} /></Field>
              <Field label="Until (optional)"><input type="date" className={inputCls} value={editing.rec.until} onChange={(e) => setD({ rec: { ...editing.rec, until: e.target.value } })} /></Field>
            </div>
          )}
          <Field label="Notes"><input className={inputCls} value={editing.notes} onChange={(e) => setD({ notes: e.target.value })} /></Field>
          <div className="flex gap-2">
            <Button size="sm" onClick={save}>Save</Button>
            <Button size="sm" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            {editing.id && <Button size="sm" variant="ghost" onClick={() => { remove(editing.id); setEditing(null); }}>Delete</Button>}
          </div>
        </Card>
      )}

      <DndContext
        sensors={sensors}
        onDragStart={(e: DragStartEvent) => setActive(agenda.find((i) => i.key === String(e.active.id)) || null)}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActive(null)}
      >
        {mode === 'day' && (
          <div className="space-y-3">
            <DropCell id={`day:${dayKey(cursor)}`} className="space-y-1 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-3">
              <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: 'var(--color-text-tertiary)' }}>All day</p>
              {allDay.length === 0 && <p className="text-[12.5px]" style={{ color: 'var(--color-text-tertiary)' }}>Nothing due. Drop a task here to set its date.</p>}
              {allDay.map((i) => <Chip key={i.key} item={i} onOpen={open} />)}
            </DropCell>
            <div className="overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
              {HOURS.map((h) => (
                <div key={h} className="flex border-t border-[var(--color-border-subtle)] first:border-t-0">
                  <div className="w-14 shrink-0 px-3 py-2 text-[11px]" style={{ color: 'var(--color-text-tertiary)' }}>{String(h).padStart(2, '0')}:00</div>
                  <DropCell id={`slot:${dayKey(cursor)}:${String(h).padStart(2, '0')}`} className="min-h-[44px] flex-1 space-y-1 p-1">
                    {timed.filter((m) => Math.min(22, Math.max(6, Math.floor(toMin(m.start || '00:00') / 60))) === h).map((i) => <Chip key={i.key} item={i} onOpen={open} />)}
                  </DropCell>
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === 'week' && (
          <div className="grid gap-2 md:grid-cols-7">
            {days.map((d) => {
              const k = dayKey(d);
              const items = byDay[k] || [];
              const isToday = k === dayKey(new Date());
              return (
                <DropCell key={k} id={`day:${k}`} className="min-h-[72px] space-y-1.5 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-2.5 md:min-h-[200px]">
                  <button onClick={() => goDay(d)} className="text-[12px] font-semibold" style={{ color: isToday ? 'var(--color-primary)' : 'var(--color-text-secondary)' }}>{format(d, 'EEE d')}</button>
                  {items.map((i) => <Chip key={i.key} item={i} onOpen={open} />)}
                </DropCell>
              );
            })}
          </div>
        )}

        {mode === 'month' && <MonthGrid days={days} cursor={cursor} byDay={byDay} onOpen={open} onDay={goDay} />}

        {mode === 'deadlines' && (
          <div className="space-y-4">
            <MonthGrid days={days} cursor={cursor} byDay={byDay} onOpen={open} onDay={goDay} tasksOnly />
            <Card className="space-y-2">
              <p className="text-[14.5px] font-semibold">Upcoming deadlines</p>
              {deadlines.length === 0 && <p className="text-[13px]" style={{ color: 'var(--color-text-tertiary)' }}>No open deadlines.</p>}
              {deadlines.map((t) => {
                const left = differenceInCalendarDays(parseDay(taskDay(t.dueDate)), new Date());
                return (
                  <button key={String(t.id)} onClick={() => selectTask(String(t.id))} className="flex w-full items-center justify-between gap-3 py-1.5 text-left">
                    <span className="truncate text-[13.5px]">{t.title}</span>
                    <span className="shrink-0 text-[12px] font-medium" style={{ color: left < 0 ? 'var(--color-destructive)' : left === 0 ? 'var(--color-warning)' : 'var(--color-text-tertiary)' }}>
                      {left < 0 ? `${-left}d overdue` : left === 0 ? 'Today' : `${left}d left`}
                    </span>
                  </button>
                );
              })}
            </Card>
          </div>
        )}

        <DragOverlay>
          {active ? (
            <div className="rounded-md px-2 py-1.5 text-[12.5px]" style={{ background: 'var(--color-surface)', borderLeft: `3px solid ${active.color}`, boxShadow: 'var(--shadow-md)' }}>{active.title}</div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </Page>
  );
}
