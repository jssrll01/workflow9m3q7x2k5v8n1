import { addDays } from 'date-fns';
import { parseDay } from '@/lib/dates';

export type NodeKind = 'start' | 'stage' | 'task' | 'condition' | 'parallel' | 'end';
export interface WFNode { id: string; kind: NodeKind; title: string; x: number; y: number; status: string; days: number }
export interface WFEdge { id: string; from: string; to: string; label: string }
export interface WFStatus { id: string; label: string; color: string; done: boolean }
export type RecType = 'none' | 'daily' | 'weekly' | 'monthly';
export interface Recurrence { type: RecType; interval: number; until: string }
export interface Schedule extends Recurrence { start: string }
export interface WFVersion { v: number; savedAt: string; note: string; name: string; nodes: WFNode[]; edges: WFEdge[]; statuses: WFStatus[] }
export interface Workflow {
  id: string; name: string; description: string;
  nodes: WFNode[]; edges: WFEdge[]; statuses: WFStatus[];
  schedule: Schedule; dependsOn: string[];
  version: number; history: WFVersion[]; createdAt: string; updatedAt: string;
}
export interface Template { id: string; name: string; description: string; nodes: WFNode[]; edges: WFEdge[]; builtin?: boolean }

export const NODE_W = 150;
export const NODE_H = 54;
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);

export const DEFAULT_STATUSES: WFStatus[] = [
  { id: 'todo', label: 'To do', color: '#8A8A94', done: false },
  { id: 'doing', label: 'In progress', color: '#4F46E5', done: false },
  { id: 'blocked', label: 'Blocked', color: '#E5484D', done: false },
  { id: 'done', label: 'Done', color: '#1E9E6E', done: true },
];

export const KIND_LABEL: Record<NodeKind, string> = {
  start: 'Start', stage: 'Stage', task: 'Task', condition: 'Condition', parallel: 'Parallel', end: 'End',
};

export function newNode(kind: NodeKind, status: string, x: number, y: number): WFNode {
  return { id: uid(), kind, title: KIND_LABEL[kind], x, y, status, days: kind === 'stage' || kind === 'task' ? 1 : 0 };
}

export function autoLayout(nodes: WFNode[], edges: WFEdge[]): WFNode[] {
  const layer: Record<string, number> = {};
  nodes.forEach((n) => { layer[n.id] = 0; });
  for (let i = 0; i <= nodes.length; i++) {
    let changed = false;
    for (const e of edges) {
      if (layer[e.from] === undefined || layer[e.to] === undefined) continue;
      if (layer[e.from] + 1 <= nodes.length && layer[e.to] < layer[e.from] + 1) {
        layer[e.to] = layer[e.from] + 1;
        changed = true;
      }
    }
    if (!changed) break;
  }
  const groups: Record<number, WFNode[]> = {};
  nodes.forEach((n) => { (groups[layer[n.id]] = groups[layer[n.id]] || []).push(n); });
  const widest = Math.max(1, ...Object.values(groups).map((g) => g.length));
  const gap = NODE_W + 30;
  const out: WFNode[] = [];
  Object.keys(groups).forEach((k) => {
    const g = groups[Number(k)];
    const offset = ((widest - g.length) * gap) / 2;
    g.forEach((n, i) => out.push({ ...n, x: 30 + offset + i * gap, y: 30 + Number(k) * (NODE_H + 56) }));
  });
  return nodes.map((n) => out.find((o) => o.id === n.id) || n);
}

export function edgeKind(e: WFEdge, nodes: WFNode[]): 'sequential' | 'branch' | 'parallel' {
  const src = nodes.find((n) => n.id === e.from);
  if (src?.kind === 'parallel') return 'parallel';
  if (src?.kind === 'condition') return 'branch';
  return 'sequential';
}

export function computeTimes(nodes: WFNode[], edges: WFEdge[]) {
  const byId = new Map(nodes.map((n) => [n.id, n] as const));
  const memo = new Map<string, { start: number; end: number }>();
  const busy = new Set<string>();
  const calc = (id: string): { start: number; end: number } => {
    const hit = memo.get(id);
    if (hit) return hit;
    const n = byId.get(id);
    if (!n || busy.has(id)) return { start: 0, end: 0 };
    busy.add(id);
    let start = 0;
    for (const e of edges) if (e.to === id) start = Math.max(start, calc(e.from).end);
    busy.delete(id);
    const dur = n.kind === 'stage' || n.kind === 'task' ? Math.max(0, n.days) : 0;
    const r = { start, end: start + dur };
    memo.set(id, r);
    return r;
  };
  nodes.forEach((n) => calc(n.id));
  return memo;
}

export function span(w: { nodes: WFNode[]; edges: WFEdge[] }): number {
  let m = 0;
  computeTimes(w.nodes, w.edges).forEach((v) => { m = Math.max(m, v.end); });
  return m;
}

export function wfStart(w: Workflow, all: Workflow[], seen: string[] = []): Date | null {
  let d: Date | null = w.schedule.start ? parseDay(w.schedule.start) : null;
  if (seen.includes(w.id)) return d;
  for (const id of w.dependsOn) {
    const dep = all.find((x) => x.id === id);
    if (!dep) continue;
    const ds = wfStart(dep, all, [...seen, w.id]);
    if (!ds) continue;
    const end = addDays(ds, Math.max(1, span(dep)));
    if (!d || end.getTime() > d.getTime()) d = end;
  }
  return d;
}

export function wouldCycle(all: Workflow[], id: string, depId: string): boolean {
  const seen = new Set<string>();
  const walk = (x: string): boolean => {
    if (x === id) return true;
    if (seen.has(x)) return false;
    seen.add(x);
    const w = all.find((a) => a.id === x);
    return !!w && w.dependsOn.some(walk);
  };
  return walk(depId);
}

export function cloneGraph(nodes: WFNode[], edges: WFEdge[]) {
  const map = new Map<string, string>();
  const ns = nodes.map((n) => { const id = uid(); map.set(n.id, id); return { ...n, id }; });
  const es = edges
    .filter((e) => map.has(e.from) && map.has(e.to))
    .map((e) => ({ ...e, id: uid(), from: map.get(e.from) as string, to: map.get(e.to) as string }));
  return { nodes: ns, edges: es };
}

type Spec = [string, NodeKind, string, number];
type ESpec = [string, string, string?];
function mk(id: string, name: string, description: string, nodes: Spec[], edges: ESpec[]): Template {
  const ns: WFNode[] = nodes.map(([k, kind, title, days]) => ({ id: k, kind, title, x: 0, y: 0, status: 'todo', days }));
  const es: WFEdge[] = edges.map(([f, t, l], i) => ({ id: 'e' + i, from: f, to: t, label: l || '' }));
  return { id, name, description, nodes: autoLayout(ns, es), edges: es, builtin: true };
}

export const BUILTIN_TEMPLATES: Template[] = [
  mk('t-approval', 'Content approval', 'Draft, review, then approve or revise',
    [['s', 'start', 'Start', 0], ['d', 'stage', 'Draft', 2], ['r', 'stage', 'Review', 1], ['c', 'condition', 'Approved?', 0],
     ['p', 'stage', 'Publish', 1], ['rv', 'task', 'Revise', 1], ['e', 'end', 'Done', 0]],
    [['s', 'd'], ['d', 'r'], ['r', 'c'], ['c', 'p', 'Yes'], ['c', 'rv', 'No'], ['rv', 'p'], ['p', 'e']]),
  mk('t-bug', 'Bug triage', 'Critical bugs take the fast lane',
    [['s', 'start', 'Start', 0], ['t', 'stage', 'Triage', 1], ['c', 'condition', 'Critical?', 0], ['h', 'task', 'Hotfix', 1],
     ['b', 'task', 'Backlog', 1], ['q', 'stage', 'Test', 1], ['r', 'stage', 'Release', 1], ['e', 'end', 'Closed', 0]],
    [['s', 't'], ['t', 'c'], ['c', 'h', 'Yes'], ['c', 'b', 'No'], ['h', 'q'], ['q', 'r'], ['r', 'e'], ['b', 'e']]),
  mk('t-onboard', 'Employee onboarding', 'Parallel setup tracks, then a check-in',
    [['s', 'start', 'Start', 0], ['a', 'stage', 'Accounts', 1], ['p', 'parallel', 'Kick off', 0], ['q', 'task', 'Equipment', 3],
     ['t', 'task', 'Training', 5], ['i', 'task', 'Intros', 2], ['c', 'stage', 'Check-in', 1], ['e', 'end', 'Done', 0]],
    [['s', 'a'], ['a', 'p'], ['p', 'q'], ['p', 't'], ['p', 'i'], ['q', 'c'], ['t', 'c'], ['i', 'c'], ['c', 'e']]),
  mk('t-sprint', 'Sprint', 'Plan, build, then test and document in parallel',
    [['s', 'start', 'Start', 0], ['p', 'stage', 'Plan', 1], ['b', 'stage', 'Build', 7], ['x', 'parallel', 'Verify', 0],
     ['t', 'task', 'Test', 2], ['d', 'task', 'Docs', 2], ['r', 'stage', 'Release', 1], ['e', 'end', 'Shipped', 0]],
    [['s', 'p'], ['p', 'b'], ['b', 'x'], ['x', 't'], ['x', 'd'], ['t', 'r'], ['d', 'r'], ['r', 'e']]),
];

export function blankGraph() {
  const nodes: WFNode[] = [
    { id: 's', kind: 'start', title: 'Start', x: 0, y: 0, status: 'todo', days: 0 },
    { id: 'a', kind: 'stage', title: 'Stage 1', x: 0, y: 0, status: 'todo', days: 1 },
    { id: 'e', kind: 'end', title: 'End', x: 0, y: 0, status: 'todo', days: 0 },
  ];
  const edges: WFEdge[] = [
    { id: 'e1', from: 's', to: 'a', label: '' },
    { id: 'e2', from: 'a', to: 'e', label: '' },
  ];
  return { nodes: autoLayout(nodes, edges), edges };
}
