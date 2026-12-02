import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { addDays, format, parseISO, startOfDay } from 'date-fns';
import { ArrowLeft, Copy, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, Field, inputCls, Page, PageHead, Seg } from '@/components/common/ui';
import { WorkflowSvg, type Sel } from '@/components/workflow/WorkflowSvg';
import { Gantt, type GRow } from '@/components/workflow/Gantt';
import { useWorkflowStore } from '@/stores/workflowStore';
import { useNotifyStore } from '@/stores/notifyStore';
import {
  autoLayout, computeTimes, newNode, NODE_H, uid, wfStart, wouldCycle,
  type NodeKind, type RecType, type Workflow,
} from '@/lib/workflowLogic';
import { dayKey, occurrences } from '@/lib/dates';

type Tab = 'build' | 'diagram' | 'gantt' | 'history' | 'settings';
const TABS: { value: Tab; label: string }[] = [
  { value: 'build', label: 'Build' }, { value: 'diagram', label: 'Diagram' }, { value: 'gantt', label: 'Gantt' },
  { value: 'history', label: 'History' }, { value: 'settings', label: 'Settings' },
];
const ADD: { kind: NodeKind; label: string }[] = [
  { kind: 'stage', label: 'Stage' }, { kind: 'task', label: 'Task' }, { kind: 'condition', label: 'Condition' },
  { kind: 'parallel', label: 'Parallel' }, { kind: 'end', label: 'End' },
];

export function WorkflowEditorPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const store = useWorkflowStore();
  const all = store.workflows;
  const wf = all.find((w) => w.id === id);
  const [tab, setTab] = useState<Tab>('build');
  const [sel, setSel] = useState<Sel>(null);
  const [connecting, setConnecting] = useState(false);
  const [from, setFrom] = useState<string | null>(null);
  const [sim, setSim] = useState<{ path: string[]; cur: string } | null>(null);
  const laid = useMemo(() => (wf ? autoLayout(wf.nodes, wf.edges) : []), [wf]);

  if (!wf) {
    return (
      <Page>
        <Link to="/workflows" className="inline-flex items-center gap-1 text-[13px]"><ArrowLeft className="h-4 w-4" /> Workflows</Link>
        <p>Workflow not found.</p>
      </Page>
    );
  }

  const patch = (p: Partial<Workflow>) => store.updateWorkflow(wf.id, p);
  const setNode = (nid: string, p: Record<string, unknown>) => patch({ nodes: wf.nodes.map((n) => (n.id === nid ? { ...n, ...p } : n)) });
  const setStatus = (nid: string, sid: string) => {
    const n = wf.nodes.find((x) => x.id === nid);
    const s = wf.statuses.find((x) => x.id === sid);
    if (!n || !s) return;
    setNode(nid, { status: sid });
    if (s.done) useNotifyStore.getState().push({ title: `${n.title} completed`, body: wf.name, kind: 'workflow', href: `/workflows/${wf.id}` });
  };
  const addNode = (kind: NodeKind) => {
    const y = wf.nodes.length ? Math.max(...wf.nodes.map((n) => n.y)) + NODE_H + 40 : 30;
    const n = newNode(kind, wf.statuses[0] ? wf.statuses[0].id : 'todo', 40, y);
    patch({ nodes: [...wf.nodes, n] });
    setSel({ type: 'node', id: n.id });
  };
  const delNode = (nid: string) => {
    patch({ nodes: wf.nodes.filter((n) => n.id !== nid), edges: wf.edges.filter((e) => e.from !== nid && e.to !== nid) });
    setSel(null);
  };
  const onNodeTap = (nid: string) => {
    if (tab === 'diagram') {
      const n = wf.nodes.find((x) => x.id === nid);
      if (!n || !wf.statuses.length) return;
      const i = wf.statuses.findIndex((s) => s.id === n.status);
      setStatus(nid, wf.statuses[(i + 1) % wf.statuses.length].id);
      return;
    }
    if (tab !== 'build' || !connecting) return;
    if (!from) { setFrom(nid); return; }
    if (from !== nid && !wf.edges.some((e) => e.from === from && e.to === nid)) {
      const src = wf.nodes.find((n) => n.id === from);
      let label = '';
      if (src && src.kind === 'condition') {
        const c = wf.edges.filter((e) => e.from === from).length;
        label = c === 0 ? 'Yes' : c === 1 ? 'No' : `Case ${c + 1}`;
      }
      patch({ edges: [...wf.edges, { id: uid(), from, to: nid, label }] });
    }
    setFrom(null);
  };

  const selNode = sel && sel.type === 'node' ? wf.nodes.find((n) => n.id === sel.id) : undefined;
  const selEdge = sel && sel.type === 'edge' ? wf.edges.find((e) => e.id === sel.id) : undefined;
  const simOuts = sim ? wf.edges.filter((e) => e.from === sim.cur) : [];
  const simNode = sim ? wf.nodes.find((n) => n.id === sim.cur) : undefined;
  const hl = [...(from ? [from] : []), ...(sim ? sim.path : [])];

  const origin = wfStart(wf, all) || startOfDay(new Date());
  const times = computeTimes(wf.nodes, wf.edges);
  const rows: GRow[] = wf.nodes.map((n) => {
    const t = times.get(n.id) || { start: 0, end: 0 };
    const s = wf.statuses.find((x) => x.id === n.status);
    return { id: n.id, label: n.title, sub: `${n.kind} · ${n.days}d`, start: t.start, end: t.end, color: s ? s.color : '#8A8A94', milestone: t.end <= t.start };
  }).sort((a, b) => a.start - b.start);
  const sd = wfStart(wf, all);
  const next = sd ? occurrences(dayKey(sd), wf.schedule, startOfDay(new Date()), addDays(new Date(), 365))[0] : undefined;
  const upStatus = (i: number, p: Record<string, unknown>) => patch({ statuses: wf.statuses.map((s, j) => (j === i ? { ...s, ...p } : s)) });
  const delStatus = (sid: string) => {
    const rest = wf.statuses.filter((s) => s.id !== sid);
    if (!rest.length) return;
    patch({ statuses: rest, nodes: wf.nodes.map((n) => (n.status === sid ? { ...n, status: rest[0].id } : n)) });
  };
  const sch = wf.schedule;
  const setSch = (p: Record<string, unknown>) => patch({ schedule: { ...sch, ...p } });

  return (
    <Page>
      <Link to="/workflows" className="inline-flex items-center gap-1 text-[13px]" style={{ color: 'var(--color-text-tertiary)' }}><ArrowLeft className="h-4 w-4" /> Workflows</Link>
      <PageHead title={wf.name} sub={`v${wf.version} · ${wf.nodes.length} steps`}>
        <Button variant="outline" size="sm" onClick={() => { const n = store.duplicateWorkflow(wf.id); if (n) nav(`/workflows/${n}`); }}><Copy className="h-3.5 w-3.5" /> Duplicate</Button>
        <Button variant="outline" size="sm" onClick={() => { const n = window.prompt('Template name', wf.name); if (n && n.trim()) store.saveAsTemplate(wf.id, n.trim()); }}>Save as template</Button>
        <Button variant="ghost" size="sm" onClick={() => { if (window.confirm('Delete this workflow?')) { store.deleteWorkflow(wf.id); nav('/workflows'); } }}><Trash2 className="h-3.5 w-3.5" /></Button>
      </PageHead>
      <Seg id="wf-tabs" value={tab} onChange={setTab} options={TABS} />

      {tab === 'build' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {ADD.map((a) => <Button key={a.kind} variant="outline" size="sm" onClick={() => addNode(a.kind)}>+ {a.label}</Button>)}
            <Button size="sm" variant={connecting ? 'default' : 'outline'} onClick={() => { setConnecting(!connecting); setFrom(null); }}>{connecting ? 'Connecting…' : 'Connect'}</Button>
            <Button variant="outline" size="sm" onClick={() => patch({ nodes: laid })}>Auto layout</Button>
            <Button variant="outline" size="sm" onClick={() => { const s = wf.nodes.find((n) => n.kind === 'start') || wf.nodes[0]; if (s) setSim({ path: [s.id], cur: s.id }); }}>Run preview</Button>
          </div>
          {connecting && <p className="text-[12.5px]" style={{ color: 'var(--color-text-tertiary)' }}>{from ? 'Now tap the step it leads to.' : 'Tap a step, then the step it leads to.'} From a condition, the first link is Yes and the second is No.</p>}
          <WorkflowSvg nodes={wf.nodes} edges={wf.edges} statuses={wf.statuses} selected={sel} highlight={hl} editable onSelect={setSel} onNodeTap={onNodeTap} onMove={(nid, x, y) => setNode(nid, { x, y })} />

          {sim && (
            <Card className="space-y-3">
              <p className="text-[13px] font-medium">Preview: {simNode ? simNode.title : ''}</p>
              <div className="flex flex-wrap gap-2">
                {simOuts.length === 0 && <span className="text-[13px]" style={{ color: 'var(--color-text-tertiary)' }}>End of the path.</span>}
                {simOuts.map((e) => {
                  const t = wf.nodes.find((n) => n.id === e.to);
                  return (
                    <Button key={e.id} size="sm" variant="outline" onClick={() => setSim({ path: [...sim.path, ...(simNode && simNode.kind === 'parallel' ? simOuts.map((o) => o.to) : [e.to])], cur: e.to })}>
                      {e.label ? `${e.label} → ` : ''}{t ? t.title : '?'}
                    </Button>
                  );
                })}
                <Button size="sm" variant="ghost" onClick={() => setSim(null)}>Close</Button>
              </div>
            </Card>
          )}

          {selNode && (
            <Card className="space-y-3">
              <Field label="Title"><input className={inputCls} value={selNode.title} onChange={(e) => setNode(selNode.id, { title: e.target.value })} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Status">
                  <select className={inputCls} value={selNode.status} onChange={(e) => setStatus(selNode.id, e.target.value)}>
                    {wf.statuses.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                </Field>
                {(selNode.kind === 'stage' || selNode.kind === 'task') && (
                  <Field label="Duration (days)"><input type="number" min={0} className={inputCls} value={selNode.days} onChange={(e) => setNode(selNode.id, { days: Math.max(0, Number(e.target.value) || 0) })} /></Field>
                )}
              </div>
              <Button variant="outline" size="sm" onClick={() => delNode(selNode.id)}><Trash2 className="h-3.5 w-3.5" /> Delete step</Button>
            </Card>
          )}
          {selEdge && (
            <Card className="space-y-3">
              <Field label="Path label (for example Yes or No)"><input className={inputCls} value={selEdge.label} onChange={(e) => patch({ edges: wf.edges.map((x) => (x.id === selEdge.id ? { ...x, label: e.target.value } : x)) })} /></Field>
              <Button variant="outline" size="sm" onClick={() => { patch({ edges: wf.edges.filter((x) => x.id !== selEdge.id) }); setSel(null); }}><Trash2 className="h-3.5 w-3.5" /> Delete link</Button>
            </Card>
          )}
        </div>
      )}

      {tab === 'diagram' && (
        <div className="space-y-3">
          <p className="text-[12.5px]" style={{ color: 'var(--color-text-tertiary)' }}>Tap a step to move it to the next status. Dashed links run in parallel; Yes/No links are conditional.</p>
          <WorkflowSvg nodes={laid} edges={wf.edges} statuses={wf.statuses} onNodeTap={onNodeTap} />
          <div className="flex flex-wrap gap-3">
            {wf.statuses.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1.5 text-[12.5px]" style={{ color: 'var(--color-text-secondary)' }}>
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />{s.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {tab === 'gantt' && (
        <div className="space-y-3">
          <p className="text-[12.5px]" style={{ color: 'var(--color-text-tertiary)' }}>Starts {format(origin, 'MMM d')}{sd ? '' : ' (set a start date in Settings)'}. Steps wait for the steps that lead to them; parallel steps overlap.</p>
          <Gantt rows={rows} origin={origin} />
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-3">
          <Card className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[14.5px] font-semibold">Current version v{wf.version}</p>
              <p className="text-[12.5px]" style={{ color: 'var(--color-text-tertiary)' }}>{wf.history.length} saved</p>
            </div>
            <Button size="sm" onClick={() => { const note = window.prompt('Version note (optional)', ''); if (note !== null) store.saveVersion(wf.id, note); }}>Save version</Button>
          </Card>
          {[...wf.history].reverse().map((h) => (
            <Card key={h.v} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[14px] font-medium">v{h.v}{h.note ? ` · ${h.note}` : ''}</p>
                <p className="text-[12.5px]" style={{ color: 'var(--color-text-tertiary)' }}>{format(parseISO(h.savedAt), 'MMM d, HH:mm')} · {h.nodes.length} steps</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => { if (window.confirm(`Restore v${h.v}? Your current state is saved first.`)) store.restoreVersion(wf.id, h.v); }}>Restore</Button>
            </Card>
          ))}
        </div>
      )}

      {tab === 'settings' && (
        <div className="space-y-4">
          <Card className="space-y-3">
            <Field label="Name"><input className={inputCls} value={wf.name} onChange={(e) => patch({ name: e.target.value })} /></Field>
            <Field label="Description"><input className={inputCls} value={wf.description} onChange={(e) => patch({ description: e.target.value })} /></Field>
          </Card>
          <Card className="space-y-3">
            <p className="text-[14.5px] font-semibold">Schedule</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Start date"><input type="date" className={inputCls} value={sch.start} onChange={(e) => setSch({ start: e.target.value })} /></Field>
              <Field label="Repeat">
                <select className={inputCls} value={sch.type} onChange={(e) => setSch({ type: e.target.value as RecType })}>
                  <option value="none">Does not repeat</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
                </select>
              </Field>
              {sch.type !== 'none' && <Field label="Every"><input type="number" min={1} className={inputCls} value={sch.interval} onChange={(e) => setSch({ interval: Math.max(1, Number(e.target.value) || 1) })} /></Field>}
              {sch.type !== 'none' && <Field label="Until (optional)"><input type="date" className={inputCls} value={sch.until} onChange={(e) => setSch({ until: e.target.value })} /></Field>}
            </div>
            <p className="text-[12.5px]" style={{ color: 'var(--color-text-tertiary)' }}>{next ? `Next run: ${format(new Date(next + 'T00:00:00'), 'EEE, MMM d')}` : 'No upcoming run.'}</p>
          </Card>
          <Card className="space-y-3">
            <p className="text-[14.5px] font-semibold">Depends on</p>
            <div className="flex flex-wrap gap-2">
              {all.filter((o) => o.id !== wf.id).length === 0 && <span className="text-[13px]" style={{ color: 'var(--color-text-tertiary)' }}>Create another workflow to link them.</span>}
              {all.filter((o) => o.id !== wf.id).map((o) => {
                const on = wf.dependsOn.includes(o.id);
                const blocked = !on && wouldCycle(all, wf.id, o.id);
                return (
                  <button key={o.id} disabled={blocked} title={blocked ? 'Would create a loop' : ''}
                    onClick={() => patch({ dependsOn: on ? wf.dependsOn.filter((d) => d !== o.id) : [...wf.dependsOn, o.id] })}
                    className="rounded-full px-3 py-1.5 text-[13px] disabled:opacity-40"
                    style={{ background: on ? 'var(--color-primary)' : 'var(--color-surface-raised)', color: on ? 'var(--color-primary-foreground)' : 'var(--color-text-secondary)' }}>
                    {o.name}
                  </button>
                );
              })}
            </div>
            <p className="text-[12.5px]" style={{ color: 'var(--color-text-tertiary)' }}>This workflow starts after the ones above finish.</p>
          </Card>
          <Card className="space-y-3">
            <p className="text-[14.5px] font-semibold">Statuses</p>
            {wf.statuses.map((s, i) => (
              <div key={s.id} className="flex items-center gap-2">
                <input type="color" value={s.color} onChange={(e) => upStatus(i, { color: e.target.value })} className="h-10 w-10 shrink-0 rounded-lg border-0 bg-transparent p-0" />
                <input className={inputCls} value={s.label} onChange={(e) => upStatus(i, { label: e.target.value })} />
                <label className="flex shrink-0 items-center gap-1.5 text-[12.5px]"><input type="checkbox" checked={s.done} onChange={(e) => upStatus(i, { done: e.target.checked })} /> Done</label>
                <Button variant="ghost" size="sm" disabled={wf.statuses.length <= 1} onClick={() => delStatus(s.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => patch({ statuses: [...wf.statuses, { id: uid(), label: 'New status', color: '#0570DE', done: false }] })}>+ Add status</Button>
          </Card>
        </div>
      )}
    </Page>
  );
}
