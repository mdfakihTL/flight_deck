import { Check, Lock, Minus } from 'lucide-react';
import { useMemo } from 'react';
import type { Agent, Subagent } from '../../domain/types';
import { useStore } from '../../store/useStore';
import { AgentAvatar, SubagentGlyph } from '../../ui/Avatar';
import { LinkButton } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Tip } from '../../ui/Layout';
import { isLiveAgent } from './crewHelpers';

type Cell = { kind: 'yes' | 'partial' | 'no'; tip: string };

function memoryCells(a: Agent): Cell[] {
  const graph: Cell =
    a.lane === 'build'
      ? { kind: 'partial', tip: 'Reads the graph, but the wall filters out the hidden acceptance tests.' }
      : a.lane === 'business'
        ? { kind: 'partial', tip: 'Reads features, specs and owners; code detail stays with the build lane.' }
        : { kind: 'yes', tip: 'Reads the graph for its context pack, with the commit it reflects.' };
  return [
    { kind: 'yes', tip: 'Reads the case file before every task and adds to it when done.' },
    graph,
    { kind: 'yes', tip: 'Follows every lesson a tech lead approved.' },
  ];
}

function CellMark({ cell }: { cell: Cell }) {
  const icon =
    cell.kind === 'yes' ? (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--good)_16%,transparent)] text-good-ink">
        <Check size={14} strokeWidth={3} aria-label="Yes" />
      </span>
    ) : cell.kind === 'partial' ? (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--wall)_12%,transparent)] text-bad-ink">
        <Lock size={13} aria-label="Partly: a wall applies" />
      </span>
    ) : (
      <span className="inline-flex h-6 w-6 items-center justify-center text-faint">
        <Minus size={14} aria-label="Not used" />
      </span>
    );
  return <Tip text={cell.tip}>{icon}</Tip>;
}

/** "What they share": the only common ground between lanes is memory and a few shared helpers. */
export function ShareMatrix() {
  const agents = useStore((s) => s.sim.agents);
  const subagents = useStore((s) => s.sim.subagents);
  const live = useMemo(() => agents.filter(isLiveAgent), [agents]);
  const shared = useMemo<Subagent[]>(() => subagents.filter((s) => s.scope === 'shared' && s.status !== 'planned'), [subagents]);
  const memoryCols = ['Case file', 'Project graph', 'Lessons'];
  return (
    <Card padded={false}>
      <div className="border-b border-line p-5">
        <p className="max-w-[78ch] text-[14px] text-ink-2">
          <b className="text-ink">Agents never talk to each other directly.</b> They share only the case file and the graph, through Flight Control, plus a few common helpers that hold no memory of their own. Everything else stays inside a lane.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-4 text-[12.5px] text-ink-2">
          <span className="inline-flex items-center gap-1.5">
            <CellMark cell={{ kind: 'yes', tip: 'Uses or reads it' }} /> uses / reads it
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CellMark cell={{ kind: 'partial', tip: 'A wall hides part of it' }} /> reads it, but a wall hides part
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CellMark cell={{ kind: 'no', tip: 'Not used' }} /> not used
          </span>
          <LinkButton to="/crew/subagents" size="sm" variant="ghost" className="ml-auto">
            All subagents →
          </LinkButton>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-190 border-collapse text-[13px]">
          <caption className="sr-only">Which agents use which shared memory and shared helpers</caption>
          <thead>
            <tr className="border-b border-line bg-surface-2">
              <th scope="col" className="sticky left-0 z-10 bg-surface-2 px-4 py-2.5 text-left text-[12px] font-bold text-muted">
                Agent
              </th>
              {memoryCols.map((c) => (
                <th key={c} scope="col" className="px-2 py-2.5 text-center text-[12px] font-bold text-ink-2">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-memory" aria-hidden="true" />
                    {c}
                  </span>
                </th>
              ))}
              {shared.map((s) => (
                <th key={s.id} scope="col" className="px-2 py-2.5 text-center text-[12px] font-bold text-ink-2">
                  <span className="inline-flex flex-col items-center gap-1">
                    <SubagentGlyph sub={s} size="xs" />
                    <span className="whitespace-nowrap">{s.name}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {live.map((a) => (
              <tr key={a.id} className="border-b border-line last:border-0 hover:bg-surface-2/60">
                <th scope="row" className="sticky left-0 z-10 bg-surface px-4 py-2 text-left">
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    <AgentAvatar agent={a} size="xs" />
                    <span className="font-semibold text-ink">{a.name}</span>
                  </span>
                </th>
                {memoryCells(a).map((cell, i) => (
                  <td key={memoryCols[i]} className="px-2 py-2 text-center">
                    <CellMark cell={cell} />
                  </td>
                ))}
                {shared.map((s) => (
                  <td key={s.id} className="px-2 py-2 text-center">
                    <CellMark cell={a.subagentIds.includes(s.id) ? { kind: 'yes', tip: `${a.name} calls ${s.name}` } : { kind: 'no', tip: `${a.name} doesn’t use ${s.name}` }} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
