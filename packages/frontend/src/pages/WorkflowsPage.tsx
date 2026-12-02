import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { Plus, Copy, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, Page, PageHead } from '@/components/common/ui';
import { useWorkflowStore } from '@/stores/workflowStore';
import { BUILTIN_TEMPLATES, wfStart, type Template } from '@/lib/workflowLogic';

export function WorkflowsPage() {
  const nav = useNavigate();
  const { workflows, templates, createWorkflow, duplicateWorkflow, deleteWorkflow, deleteTemplate } = useWorkflowStore();
  const allTemplates = [...BUILTIN_TEMPLATES, ...templates];

  const start = (tpl?: Template) => {
    const name = window.prompt('Workflow name', tpl ? tpl.name : 'New workflow');
    if (!name || !name.trim()) return;
    nav(`/workflows/${createWorkflow(name.trim(), tpl)}`);
  };

  return (
    <Page>
      <PageHead title="Workflows" sub={`${workflows.length} workflow${workflows.length === 1 ? '' : 's'}`}>
        <Button onClick={() => start()}><Plus className="h-4 w-4" /> New</Button>
      </PageHead>

      {workflows.length === 0 ? (
        <Card className="text-center">
          <p className="text-[15px] font-medium">No workflows yet</p>
          <p className="mt-1 text-[13px]" style={{ color: 'var(--color-text-tertiary)' }}>Start blank, or pick a template below.</p>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {workflows.map((w) => {
            const sd = wfStart(w, workflows);
            return (
              <Card key={w.id} className="cursor-pointer transition-colors hover:border-[var(--color-border-strong)]">
                <div onClick={() => nav(`/workflows/${w.id}`)} className="space-y-1">
                  <p className="truncate text-[15px] font-semibold">{w.name}</p>
                  <p className="text-[12.5px]" style={{ color: 'var(--color-text-tertiary)' }}>
                    {w.nodes.length} steps · v{w.version}
                    {sd ? ` · starts ${format(sd, 'MMM d')}` : ' · not scheduled'}
                    {w.schedule.type !== 'none' ? ` · repeats ${w.schedule.type}` : ''}
                  </p>
                </div>
                <div className="mt-3 flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => { const id = duplicateWorkflow(w.id); if (id) nav(`/workflows/${id}`); }}><Copy className="h-3.5 w-3.5" /> Duplicate</Button>
                  <Button variant="ghost" size="sm" onClick={() => { if (window.confirm(`Delete "${w.name}"?`)) deleteWorkflow(w.id); }}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <div className="space-y-3">
        <h2 style={{ fontSize: 17, fontWeight: 600 }}>Templates</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {allTemplates.map((t) => (
            <Card key={t.id}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-semibold">{t.name}</p>
                  <p className="text-[12.5px]" style={{ color: 'var(--color-text-tertiary)' }}>{t.description}</p>
                </div>
                {!t.builtin && (
                  <button aria-label="Delete template" onClick={() => deleteTemplate(t.id)} style={{ color: 'var(--color-text-tertiary)' }}><Trash2 className="h-4 w-4" /></button>
                )}
              </div>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => start(t)}>Use template</Button>
            </Card>
          ))}
        </div>
      </div>
    </Page>
  );
}
