import { ListTree } from 'lucide-react';
import { useMemo } from 'react';
import { NODE_TYPE_ORDER } from '../../../domain/graph/meta';
import { isHiddenTest } from '../../../domain/graph/queries';
import type { KgGraph, KgNode } from '../../../domain/graph/types';
import { cn } from '../../../ui/cn';
import { FAMILY_COLOR, familyOf } from './nodeStyle';

/** The keyboard-friendly way through the graph: every visible node as a button, grouped by type. */
export function AtlasList({ graph, visible, selected, onSelect, walled }: { graph: KgGraph; visible: ReadonlySet<string>; selected: string | null; onSelect: (id: string) => void; walled: boolean }) {
  const groups = useMemo(() => {
    const byType = new Map<string, KgNode[]>();
    for (const n of graph.nodes) {
      if (!visible.has(n.id) || n.retired) continue;
      byType.set(n.type, [...(byType.get(n.type) ?? []), n]);
    }
    return NODE_TYPE_ORDER.filter((t) => byType.has(t)).map((t) => ({ type: t, nodes: byType.get(t) ?? [] }));
  }, [graph, visible]);
  return (
    <details className="group rounded-2xl border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-[13px] font-semibold text-ink-2 hover:text-ink">
        <ListTree size={15} className="text-muted" aria-hidden="true" />
        Browse the graph as a list (keyboard friendly)
        <span className="ml-auto text-[12px] font-normal text-muted">{groups.reduce((s, g) => s + g.nodes.length, 0)} nodes</span>
      </summary>
      <div className="grid gap-3 border-t border-line px-4 py-3 sm:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => (
          <div key={g.type}>
            <div className="mb-1 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.08em] text-faint">
              <span className="h-2 w-2 rounded-full" style={{ background: FAMILY_COLOR[familyOf(g.type)] }} aria-hidden="true" />
              {g.type} ({g.nodes.length})
            </div>
            <ul className="space-y-0.5">
              {g.nodes.map((n) => {
                const hidden = walled && isHiddenTest(n);
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(n.id)}
                      aria-current={selected === n.id}
                      className={cn('w-full truncate rounded-md px-2 py-0.5 text-left font-mono text-[12px] hover:bg-surface-2', selected === n.id ? 'bg-accent-soft text-ink' : 'text-ink-2')}
                    >
                      {hidden ? 'Hidden test (behind the wall)' : n.name}
                      {n.status !== 'fact' && <span className="ml-1.5 font-sans text-[11px] text-muted">· {n.status}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}
