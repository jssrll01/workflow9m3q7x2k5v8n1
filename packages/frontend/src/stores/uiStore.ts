import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Theme, ViewMode, CreateTaskInput } from '@workflow/shared';

interface UIStore {
  theme: Theme;
  activeView: ViewMode;
  sidebarCollapsed: boolean;
  isMobileDrawerOpen: boolean;
  selectedTaskId: string | null;
  isQuickCaptureOpen: boolean;
  isTaskFormOpen: boolean;
  taskFormDefaults: Partial<CreateTaskInput> | null;

  setTheme: (theme: Theme) => void;
  setActiveView: (view: ViewMode) => void;
  toggleSidebar: () => void;
  openMobileDrawer: () => void;
  closeMobileDrawer: () => void;
  selectTask: (id: string | null) => void;
  toggleQuickCapture: () => void;
  openTaskForm: (defaultValues?: Partial<CreateTaskInput>) => void;
  closeTaskForm: () => void;
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export const useUIStore = create<UIStore>()(
  persist(
    (set) => ({
      theme: 'light',
      activeView: 'list',
      sidebarCollapsed: false,
      isMobileDrawerOpen: false,
      selectedTaskId: null,
      isQuickCaptureOpen: false,
      isTaskFormOpen: false,
      taskFormDefaults: null,

      setTheme: (input) => {
        const theme: Theme = input === 'dark' ? 'dark' : 'light';
        applyTheme(theme);
        set({ theme });
      },

      setActiveView: (activeView) => set({ activeView }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      openMobileDrawer: () => set({ isMobileDrawerOpen: true }),
      closeMobileDrawer: () => set({ isMobileDrawerOpen: false }),
      selectTask: (selectedTaskId) => set({ selectedTaskId }),
      toggleQuickCapture: () => set((s) => ({ isQuickCaptureOpen: !s.isQuickCaptureOpen })),

      openTaskForm: (defaultValues) =>
        set({ isTaskFormOpen: true, taskFormDefaults: defaultValues || null }),
      closeTaskForm: () => set({ isTaskFormOpen: false, taskFormDefaults: null }),
    }),
    {
      name: 'workflow-ui',
      partialize: (s) => ({ theme: s.theme, activeView: s.activeView, sidebarCollapsed: s.sidebarCollapsed }),
      onRehydrateStorage: () => (state) => {
        if (state) state.setTheme(state.theme === 'dark' ? 'dark' : 'light');
      },
    },
  ),
);
