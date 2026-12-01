import { MessageSquareText } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { KgGraph, KgNode } from '../../../domain/graph/types';
import { EV } from '../../../domain/missions';
import { useActions, useCan } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { Button } from '../../../ui/Button';
import { cn } from '../../../ui/cn';
import { AskGraph, highlightFor, type QueryId } from './AskGraph';
import { AtlasFilters, type AtlasFilterState, AtlasLegend, DEFAULT_FILTERS } from './AtlasFilters';
import { AtlasGraph } from './AtlasGraph';
import { AtlasList } from './AtlasList';
import { ContextPackModal } from './ContextPackModal';
import { computeLayout } from './layout';
import { NodeDetails } from './NodeDetails';
import { familyOf } from './nodeStyle';

function passes(n: KgNode, f: AtlasFilterState): boolean {
  if (n.retired) return false;
  if (f.project !== 'all' && n.project !== f.project) return false;
  if (!f.statuses.has(n.status)) return false;
  if (!f.families.has(familyOf(n.type))) return false;
  return f.types.size === 0 || f.types.has(n.type);
}

function searchMatches(graph: KgGraph, q: string): Set<string> | null {
  const t = q.trim().toLowerCase();
  if (!t) return null;
  return new Set(graph.nodes.filter((n) => `${n.name} ${n.type} ${n.source}`.toLowerCase().includes(t)).map((n) => n.id));
}

/** The Atlas: the project graph to explore, plus the questions agents ask it. */
export function AtlasSection() {
  const graph = useStore((s) => s.sim.graph);
  const tableCards = useStore((s) => s.sim.tableCards);
  const crmDev = useStore((s) => s.sim.repos.find((r) => r.repo === 'crm_portal' && r.branch === 'dev'));
  const { emit } = useActions();
  const canSeeHidden = useCan('see.hiddenTests');
  const layout = useMemo(() => computeLayout(graph), [graph]);
  const [filters, setFilters] = useState<AtlasFilterState>(DEFAULT_FILTERS);
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState<QueryId | null>(null);
  const [lane, setLane] = useState<'build' | 'test'>('build');
  const [packOpen, setPackOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(true);
  // The side column only exists while it has something in it; otherwise the map takes the full width.
  const side = askOpen || selected !== null;

  const viewGraph = useMemo<KgGraph>(() => ({ nodes: graph.nodes, edges: graph.edges.filter((e) => filters.statuses.has(e.status)) }), [graph, filters.statuses]);
  const visible = useMemo(() => new Set(graph.nodes.filter((n) => passes(n, filters)).map((n) => n.id)), [graph, filters]);
  const matches = useMemo(() => searchMatches(graph, filters.search), [graph, filters.search]);
  const highlight = useMemo(() => (query ? highlightFor(graph, query, lane) : null), [graph, query, lane]);

  const freshness = crmDev
    ? `Answer from crm_portal @ dev ${crmDev.indexed} · ${crmDev.status === 'synced' ? 'synced' : `behind: repo at ${crmDev.latest}`}`
    : 'Answer from the latest indexed commit';

  const ask = (q: QueryId) => {
    setQuery(q);
    setFilters((f) => ({ ...DEFAULT_FILTERS, search: '', statuses: f.statuses.size === 3 ? f.statuses : DEFAULT_FILTERS.statuses }));
    emit({ type: EV.atlasQuery, data: { q } });
  };
  const clear = () => {
    setQuery(null);
    setLane('build');
  };

  return (
    <div className={cn('grid gap-4', side && 'xl:grid-cols-[minmax(0,1fr)_380px]')}>
      <div className="min-w-0 space-y-3">
        <AtlasFilters value={filters} onChange={setFilters} matches={matches ? Array.from(matches).filter((id) => visible.has(id)).length : null} />
        <AtlasGraph
          graph={viewGraph}
          layout={layout}
          visible={visible}
          highlight={highlight}
          matches={matches}
          selected={selected}
          onSelect={setSelected}
          hideHiddenTests={!canSeeHidden}
          className="h-105 sm:h-130 2xl:h-150"
          actions={
            !askOpen && (
              <Button size="sm" variant="secondary" icon={<MessageSquareText size={14} />} onClick={() => setAskOpen(true)}>
                Ask the graph
              </Button>
            )
          }
        />
        <AtlasLegend walled={!canSeeHidden} />
        <AtlasList graph={graph} visible={visible} selected={selected} onSelect={setSelected} walled={!canSeeHidden} />
      </div>
      {side && (
        <div className="min-w-0 space-y-3">
          {selected && <NodeDetails graph={graph} id={selected} walled={!canSeeHidden} onSelect={setSelected} onClose={() => setSelected(null)} />}
          {askOpen && (
            <AskGraph
              graph={graph}
              active={query}
              lane={lane}
              freshness={freshness}
              tableCards={tableCards}
              onAsk={ask}
              onLane={setLane}
              onClear={clear}
              onOpenPack={() => setPackOpen(true)}
              onHide={() => setAskOpen(false)}
            />
          )}
        </div>
      )}
      <ContextPackModal open={packOpen} onClose={() => setPackOpen(false)} graph={graph} header={`# graph: crm_portal @ dev ${crmDev?.indexed ?? '4be21c9'}, ${crmDev?.status ?? 'synced'}\nSpec\n  CRM-231 tech spec v3  # approved, never “latest”\n`} />
    </div>
  );
}
