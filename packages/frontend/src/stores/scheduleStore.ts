import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { uid, type Recurrence } from '@/lib/workflowLogic';

export interface Meeting {
  id: string; title: string; date: string; start: string; end: string; notes: string;
  rec: Recurrence; reminder: number;
}

interface SState {
  meetings: Meeting[];
  add: (m: Omit<Meeting, 'id'>) => void;
  update: (id: string, p: Partial<Meeting>) => void;
  remove: (id: string) => void;
}

export const useScheduleStore = create<SState>()(
  persist(
    (set) => ({
      meetings: [],
      add: (m) => set((s) => ({ meetings: [...s.meetings, { ...m, id: uid() }] })),
      update: (id, p) => set((s) => ({ meetings: s.meetings.map((m) => (m.id === id ? { ...m, ...p } : m)) })),
      remove: (id) => set((s) => ({ meetings: s.meetings.filter((m) => m.id !== id) })),
    }),
    { name: 'workflow-meetings-v1' },
  ),
);
