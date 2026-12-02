import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { uid } from '@/lib/workflowLogic';

export interface Notice {
  id: string; title: string; body: string; at: string; read: boolean;
  kind: 'info' | 'reminder' | 'workflow'; href?: string;
}

interface NState {
  items: Notice[];
  fired: string[];
  push: (n: { title: string; body: string; kind: Notice['kind']; href?: string }, key?: string) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  clear: () => void;
}

export const useNotifyStore = create<NState>()(
  persist(
    (set, get) => ({
      items: [],
      fired: [],
      push: (n, key) => {
        if (key && get().fired.includes(key)) return;
        const item: Notice = { id: uid(), at: new Date().toISOString(), read: false, ...n };
        set((s) => ({
          items: [item, ...s.items].slice(0, 100),
          fired: key ? [...s.fired, key].slice(-400) : s.fired,
        }));
      },
      markRead: (id) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, read: true } : i)) })),
      markAllRead: () => set((s) => ({ items: s.items.map((i) => ({ ...i, read: true })) })),
      clear: () => set({ items: [] }),
    }),
    { name: 'workflow-notifications-v1' },
  ),
);
