import { useRef, useState } from 'react';
import type { PointerEvent as RPointerEvent } from 'react';
import { edgeKind, NODE_H as H, NODE_W as W, type WFEdge, type WFNode, type WFStatus } from '@/lib/workflowLogic';

export type Sel = { type: 'node' | 'edge'; id: string } | null;

interface Props {
  nodes: WFNode[];
  edges: WFEdge[];
  statuses: WFStatus[];
  selected?: Sel;
  highlight?: string[];
  editable?: boolean;
  onSelect?: (s: Sel) => void;
  onMove?: (id: string, x: number, y: number) => void;
  onNodeTap?: (id: string) => void;
}

const MK: Record<string, string> = {
  gray: 'var(--color-border-strong)',
  primary: 'var(--color-primary)',
  green: 'var(--color-success)',
  red: 'var(--color-destructive)',
};
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

export function WorkflowSvg({ nodes, edges, statuses, selected, highlight = [], editable, onSelect, onMove, onNodeTap }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; ox: number; oy: number; sx: number; sy: number; moved: boolean } | null>(null);
  const [live, setLive] = useState<{ id: string; x: number; y: number } | null>(null);

  const pos = (n: WFNode) => (live && live.id === n.id ? { x: live.x, y: live.y } : { x: n.x, y: n.y });
  const byId = new Map(nodes.map((n) => [n.id, n] as const));
  let maxX = 320;
  let maxY = 220;
  nodes.forEach((n) => {
    const p = pos(n);
    maxX = Math.max(maxX, p.x + W + 40);
    maxY = Math.max(maxY, p.y + H + 60);
  });

  const down = (e: RPointerEvent, n: WFNode) => {
    e.stopPropagation();
    if (editable) (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const r = svgRef.current!.getBoundingClientRect();
    drag.current = { id: n.id, ox: e.clientX - r.left - n.x, oy: e.clientY - r.top - n.y, sx: e.clientX, sy: e.clientY, moved: false };
  };
  const move = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d || !editable) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
    d.moved = true;
    const r = svgRef.current!.getBoundingClientRect();
    setLive({ id: d.id, x: Math.max(8, Math.round(e.clientX - r.left - d.ox)), y: Math.max(8, Math.round(e.clientY - r.top - d.oy)) });
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved && live) onMove?.(d.id, live.x, live.y);
    else {
      onNodeTap?.(d.id);
      onSelect?.({ type: 'node', id: d.id });
    }
    setLive(null);
  };

  const shape = (n: WFNode, on: boolean) => {
    const st = { fill: 'var(--color-surface)', stroke: on ? 'var(--color-primary)' : 'var(--color-border-strong)', strokeWidth: on ? 2.25 : 1.25 };
    if (n.kind === 'start' || n.kind === 'end') return <rect width={W} height={H} rx={H / 2} style={{ ...st, fill: 'var(--color-surface-raised)' }} />;
    if (n.kind === 'condition') return <polygon points={`${W / 2},0 ${W},${H / 2} ${W / 2},${H} 0,${H / 2}`} style={{ ...st, fill: 'var(--color-warning-muted)' }} />;
    if (n.kind === 'parallel') {
      return (
        <>
          <rect width={W} height={H} rx={10} style={{ ...st, fill: 'var(--color-primary-muted)' }} />
          <path d="M16 15v24M23 15v24" style={{ stroke: 'var(--color-primary)', strokeWidth: 2.5, strokeLinecap: 'round' }} />
        </>
      );
    }
    const s = statuses.find((x) => x.id === n.status);
    return (
      <>
        <rect width={W} height={H} rx={12} style={{ ...st, fill: n.kind === 'task' ? 'var(--color-surface-raised)' : 'var(--color-surface)' }} />
        <rect x={0} y={12} width={4} height={H - 24} rx={2} style={{ fill: s ? s.color : 'var(--color-border-strong)' }} />
      </>
    );
  };

  return (
    <div
      className="overflow-auto rounded-2xl border border-[var(--color-border-subtle)]"
      style={{
        maxHeight: '68vh',
        background: 'var(--color-surface)',
        backgroundImage: 'radial-gradient(var(--color-border) 1px, transparent 1px)',
        backgroundSize: '18px 18px',
      }}
    >
      <svg
        ref={svgRef}
        width={maxX}
        height={maxY}
        style={{ display: 'block', minWidth: '100%' }}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => { drag.current = null; setLive(null); }}
        onPointerDown={() => onSelect?.(null)}
      >
        <defs>
          {Object.keys(MK).map((k) => (
            <marker key={k} id={`wf-ar-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" style={{ fill: MK[k] }} />
            </marker>
          ))}
        </defs>
        {edges.map((e) => {
          const a = byId.get(e.from);
          const b = byId.get(e.to);
          if (!a || !b) return null;
          const pa = pos(a);
          const pb = pos(b);
          const x1 = pa.x + W / 2;
          const y1 = pa.y + H;
          const x2 = pb.x + W / 2;
          const y2 = pb.y;
          const dy = Math.max(36, Math.abs(y2 - y1) / 2);
          const d = `M${x1},${y1} C${x1},${y1 + dy} ${x2},${y2 - dy} ${x2},${y2}`;
          const kind = edgeKind(e, nodes);
          const isSel = selected?.type === 'edge' && selected.id === e.id;
          const lab = e.label.toLowerCase();
          const key = isSel ? 'primary' : lab === 'yes' ? 'green' : lab === 'no' ? 'red' : kind === 'parallel' ? 'primary' : 'gray';
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          return (
            <g key={e.id}>
              <path d={d} fill="none" style={{ stroke: MK[key], strokeWidth: isSel ? 3 : 1.75 }} strokeDasharray={kind === 'parallel' ? '5 4' : undefined} markerEnd={`url(#wf-ar-${key})`} />
              {editable && (
                <path d={d} fill="none" stroke="transparent" strokeWidth={16} style={{ cursor: 'pointer' }}
                  onPointerDown={(ev) => { ev.stopPropagation(); onSelect?.({ type: 'edge', id: e.id }); }} />
              )}
              {e.label && (
                <g style={{ pointerEvents: 'none' }}>
                  <rect x={mx - (e.label.length * 3.4 + 7)} y={my - 9} width={e.label.length * 6.8 + 14} height={18} rx={9} style={{ fill: 'var(--color-surface)', stroke: MK[key] }} />
                  <text x={mx} y={my} textAnchor="middle" dominantBaseline="central" style={{ fill: MK[key], fontSize: 11, fontWeight: 600 }}>{e.label}</text>
                </g>
              )}
            </g>
          );
        })}
        {nodes.map((n) => {
          const p = pos(n);
          const on = (selected?.type === 'node' && selected.id === n.id) || highlight.includes(n.id);
          const s = statuses.find((x) => x.id === n.status);
          const two = n.kind === 'stage' || n.kind === 'task';
          return (
            <g key={n.id} transform={`translate(${p.x},${p.y})`} onPointerDown={(e) => down(e, n)} style={{ cursor: editable ? 'grab' : 'pointer', touchAction: 'none' }}>
              {shape(n, on)}
              <text x={W / 2 + (n.kind === 'parallel' ? 8 : 0)} y={two ? H / 2 - 6 : H / 2} textAnchor="middle" dominantBaseline="central" style={{ fill: 'var(--color-text-primary)', fontSize: 13, fontWeight: 500, pointerEvents: 'none' }}>
                {cut(n.title, n.kind === 'condition' ? 14 : 18)}
              </text>
              {two && (
                <text x={W / 2} y={H / 2 + 11} textAnchor="middle" dominantBaseline="central" style={{ fill: 'var(--color-text-tertiary)', fontSize: 10.5, pointerEvents: 'none' }}>
                  {s ? s.label : ''} · {n.days}d
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
