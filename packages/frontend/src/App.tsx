import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppShell } from '@/components/layout/AppShell';
import { TasksPage } from '@/pages/TasksPage';
import { Toaster } from '@/components/ui/Toaster';
import { NotificationHost } from '@/components/notify/NotificationHost';
import { useKeyboard } from '@/lib/hooks/useKeyboard';
import { useTheme } from '@/lib/hooks/useTheme';

const PlannerPage = lazy(() => import('@/pages/PlannerPage').then((m) => ({ default: m.PlannerPage })));
const SettingsPage = lazy(() => import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const WorkflowsPage = lazy(() => import('@/pages/WorkflowsPage').then((m) => ({ default: m.WorkflowsPage })));
const WorkflowEditorPage = lazy(() => import('@/pages/WorkflowEditorPage').then((m) => ({ default: m.WorkflowEditorPage })));
const SchedulePage = lazy(() => import('@/pages/SchedulePage').then((m) => ({ default: m.SchedulePage })));
const TimelinePage = lazy(() => import('@/pages/TimelinePage').then((m) => ({ default: m.TimelinePage })));
const NotificationsPage = lazy(() => import('@/pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="h-full"
      >
        <Suspense fallback={<div className="flex-1" />}>
          <Routes location={location}>
            <Route path="/" element={<TasksPage />} />
            <Route path="/planner" element={<PlannerPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/workflows" element={<WorkflowsPage />} />
            <Route path="/workflows/:id" element={<WorkflowEditorPage />} />
            <Route path="/schedule" element={<SchedulePage />} />
            <Route path="/timeline" element={<TimelinePage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
          </Routes>
        </Suspense>
      </motion.div>
    </AnimatePresence>
  );
}

function AppContent() {
  useKeyboard();
  useTheme();
  return (
    <AppShell>
      <AnimatedRoutes />
    </AppShell>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <TooltipProvider>
        <AppContent />
        <Toaster />
        <NotificationHost />
      </TooltipProvider>
    </BrowserRouter>
  );
}
