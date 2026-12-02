import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  blankGraph, cloneGraph, DEFAULT_STATUSES, uid,
  type Template, type WFEdge, type WFNode, type WFVersion, type Workflow,
} from '@/lib/workflowLogic';

const now = () => new Date().toISOString();
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const lastV = (w: Workflow) => (w.history.length ? w.history[w.history.length - 1].v : 0);
const snap = (w: Workflow, note: string, v: number): WFVersion => ({
  v, savedAt: now(), note, name: w.name, nodes: clone(w.nodes), edges: clone(w.edges), statuses: clone(w.statuses),
});

interface WState {
  workflows: Workflow[];
  templates: Template[];
  createWorkflow: (name: string, tpl?: { nodes: WFNode[]; edges: WFEdge[] }) => string;
  updateWorkflow: (id: string, p: Partial<Workflow>) => void;
  deleteWorkflow: (id: string) => void;
  duplicateWorkflow: (id: string) => string;
  saveVersion: (id: string, note: string) => void;
  restoreVersion: (id: string, v: number) => void;
  saveAsTemplate: (id: string, name: string) => void;
  deleteTemplate: (id: string) => void;
}

export const useWorkflowStore = create<WState>()(
  persist(
    (set, get) => ({
      workflows: [],
      templates: [],
      createWorkflow: (name, tpl) => {
        const base = tpl || blankGraph();
        const g = cloneGraph(base.nodes, base.edges);
        const w: Workflow = {
          id: uid(), name, description: '', nodes: g.nodes, edges: g.edges,
          statuses: clone(DEFAULT_STATUSES),
          schedule: { start: '', type: 'none', interval: 1, until: '' },
          dependsOn: [], version: 1, history: [], createdAt: now(), updatedAt: now(),
        };
        set((s) => ({ workflows: [w, ...s.workflows] }));
        return w.id;
      },
      updateWorkflow: (id, p) =>
        set((s) => ({ workflows: s.workflows.map((w) => (w.id === id ? { ...w, ...p, updatedAt: now() } : w)) })),
      deleteWorkflow: (id) =>
        set((s) => ({
          workflows: s.workflows.filter((w) => w.id !== id).map((w) => ({ ...w, dependsOn: w.dependsOn.filter((d) => d !== id) })),
        })),
      duplicateWorkflow: (id) => {
        const w = get().workflows.find((x) => x.id === id);
        if (!w) return '';
        const g = cloneGraph(w.nodes, w.edges);
        const copy: Workflow = {
          ...clone(w), id: uid(), name: `${w.name} (copy)`, nodes: g.nodes, edges: g.edges,
          version: 1, history: [], createdAt: now(), updatedAt: now(),
        };
        set((s) => ({ workflows: [copy, ...s.workflows] }));
        return copy.id;
      },
      saveVersion: (id, note) =>
        set((s) => ({
          workflows: s.workflows.map((w) => {
            if (w.id !== id) return w;
            const v = lastV(w) + 1;
            return { ...w, version: v, history: [...w.history, snap(w, note, v)].slice(-30), updatedAt: now() };
          }),
        })),
      restoreVersion: (id, v) =>
        set((s) => ({
          workflows: s.workflows.map((w) => {
            if (w.id !== id) return w;
            const h = w.history.find((x) => x.v === v);
            if (!h) return w;
            const nv = lastV(w) + 1;
            return {
              ...w, name: h.name, nodes: clone(h.nodes), edges: clone(h.edges), statuses: clone(h.statuses),
              history: [...w.history, snap(w, `Before restoring v${v}`, nv)].slice(-30), version: nv + 1, updatedAt: now(),
            };
          }),
        })),
      saveAsTemplate: (id, name) => {
        const w = get().workflows.find((x) => x.id === id);
        if (!w) return;
        const t: Template = { id: uid(), name, description: `${w.nodes.length} steps`, nodes: clone(w.nodes), edges: clone(w.edges) };
        set((s) => ({ templates: [t, ...s.templates] }));
      },
      deleteTemplate: (id) => set((s) => ({ templates: s.templates.filter((t) => t.id !== id) })),
    }),
    { name: 'workflow-flows-v1' },
  ),
);
