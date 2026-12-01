import { AnimatePresence } from 'framer-motion';
import { Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ERAS } from '../../domain/era';
import { LANES } from '../../domain/roles';
import type { Agent, Lane } from '../../domain/types';
import { useStore } from '../../store/useStore';
import { Segmented, Toggle } from '../../ui/Controls';
import { EmptyState } from '../../ui/Layout';
import { AgentCard } from './AgentCard';
import { activeCountsKey, isLiveAgent, parseCounts } from './crewHelpers';

type LaneFilter = 'all' | Lane;
type PhaseFilter = 'all' | '1' | '2' | '3';
type StatusFilter = 'all' | 'working' | 'paused';

function useCrewList(): Agent[] {
  return useStore((s) => s.sim.agents);
}

/** The storyline: 7 in the pilot, 13 when all of TDRF runs, about 40 across the company. */
function Storyline({ agents }: { agents: Agent[] }) {
  const live = agents.filter(isLiveAgent).length;
  const steps = ERAS.slice(0, 3).map((e) => ({ label: `Phase ${e.phase}`, when: e.when, n: e.agentsTarget }));
  return (
    <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-ink-2">
      <span className="font-semibold text-ink">{live} live now</span>
      <span className="text-faint">·</span>
      {steps.map((s, i) => (
        <span key={s.label} className="inline-flex items-center gap-2">
          <span>
            <b className="font-display text-[15px] font-extrabold text-ink">{i === 2 ? `~${s.n}` : s.n}</b> in {s.label} <span className="text-muted">({s.when})</span>
          </span>
          {i < steps.length - 1 && <span className="text-accent">→</span>}
        </span>
      ))}
    </div>
  );
}

export function AgentGrid() {
  const agents = useCrewList();
  const countsKey = useStore((s) => activeCountsKey(s.sim));
  const [lane, setLane] = useState<LaneFilter>('all');
  const [phase, setPhase] = useState<PhaseFilter>('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [future, setFuture] = useState(false);

  const lanes = useMemo(() => Array.from(new Set(agents.map((a) => a.lane))), [agents]);
  const shown = useMemo(() => {
    const counts = parseCounts(countsKey);
    return agents
      .filter((a) => a.status !== 'retired')
      .filter((a) => future || a.status !== 'planned')
      .filter((a) => lane === 'all' || a.lane === lane)
      .filter((a) => phase === 'all' || String(a.phase) === phase)
      .filter((a) => status === 'all' || (status === 'working' ? (counts[a.id] ?? 0) > 0 : a.status === 'paused' || a.status === 'resting'));
  }, [agents, countsKey, lane, phase, status, future]);

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-line bg-surface-2 p-3 lg:flex-row lg:items-center">
        <Storyline agents={agents} />
        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          <Toggle checked={future} onChange={setFuture} label="Show future crew" showLabel size="sm" />
        </div>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented<LaneFilter>
          size="sm"
          label="Lane"
          value={lane}
          onChange={setLane}
          options={[{ value: 'all', label: 'All lanes' }, ...lanes.map((l) => ({ value: l, label: LANES[l].label }))]}
        />
        <Segmented<PhaseFilter>
          size="sm"
          label="Phase"
          value={phase}
          onChange={(v) => {
            setPhase(v);
            if (v === '2' || v === '3') setFuture(true);
          }}
          options={[
            { value: 'all', label: 'All phases' },
            { value: '1', label: 'P1' },
            { value: '2', label: 'P2' },
            { value: '3', label: 'P3' },
          ]}
        />
        <Segmented<StatusFilter>
          size="sm"
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: 'Any status' },
            { value: 'working', label: 'Working now' },
            { value: 'paused', label: 'Paused' },
          ]}
        />
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={<Users size={22} />} title="No agents match" body="Change a filter, or switch on “Show future crew” to see who joins next." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          <AnimatePresence initial={false}>
            {shown.map((a) => (
              <AgentCard key={a.id} agent={a} />
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
