import { addDays, format } from 'date-fns';
import type { Task } from '@workflow/shared';
import { dayKey, parseDay, taskDay } from '@/lib/dates';
import { wfStart, type Recurrence, type Workflow } from '@/lib/workflowLogic';
import type { Meeting } from '@/stores/scheduleStore';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const d8 = (k: string) => k.replace(/-/g, '');
const rrule = (r: Recurrence, timed: boolean) =>
  r.type === 'none'
    ? []
    : [`RRULE:FREQ=${r.type.toUpperCase()};INTERVAL=${Math.max(1, r.interval)}${r.until ? ';UNTIL=' + d8(r.until) + (timed ? 'T235959' : '') : ''}`];

export function buildIcs(tasks: Task[], meetings: Meeting[], workflows: Workflow[]): string {
  const L: string[] = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//WorkFlow//EN', 'CALSCALE:GREGORIAN'];
  const stamp = format(new Date(), "yyyyMMdd'T'HHmmss");
  for (const t of tasks) {
    const day = taskDay(t.dueDate);
    if (!day || t.status === 'archived') continue;
    L.push('BEGIN:VEVENT', `UID:task-${t.id}@workflow`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d8(day)}`,
      `DTEND;VALUE=DATE:${d8(dayKey(addDays(parseDay(day), 1)))}`, `SUMMARY:${esc('Due: ' + t.title)}`, 'END:VEVENT');
  }
  for (const m of meetings) {
    L.push('BEGIN:VEVENT', `UID:meeting-${m.id}@workflow`, `DTSTAMP:${stamp}`,
      `DTSTART:${d8(m.date)}T${m.start.replace(':', '')}00`, `DTEND:${d8(m.date)}T${m.end.replace(':', '')}00`,
      `SUMMARY:${esc(m.title)}`, ...(m.notes ? [`DESCRIPTION:${esc(m.notes)}`] : []), ...rrule(m.rec, true));
    if (m.reminder >= 0) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:-PT${m.reminder}M`, 'DESCRIPTION:Reminder', 'END:VALARM');
    L.push('END:VEVENT');
  }
  for (const w of workflows) {
    const sd = wfStart(w, workflows);
    if (!sd) continue;
    const k = dayKey(sd);
    L.push('BEGIN:VEVENT', `UID:workflow-${w.id}@workflow`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d8(k)}`,
      `DTEND;VALUE=DATE:${d8(dayKey(addDays(sd, 1)))}`, `SUMMARY:${esc('Workflow: ' + w.name)}`, ...rrule(w.schedule, false), 'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.join('\r\n');
}

export function downloadIcs(text: string, name = 'workflow-calendar.ics') {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
