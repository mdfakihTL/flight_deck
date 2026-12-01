import { useMemo } from 'react';
import type { AgentStatus, Lane, SubagentKind, SubagentScope } from '../../../domain/types';
import { useStore } from '../../../store/useStore';
import { activeCountsKey, agentFill, agentsKeyOf, parseCounts, subsKeyOf } from '../crewHelpers';

export interface HAgent {
  id: string;
  name: string;
  pitchName?: string;
  mission: string;
  icon: string;
  lane: Lane;
  phase: 1 | 2 | 3;
  status: AgentStatus;
  fill: string;
  subagentIds: string[];
  active: number;
  planned: boolean;
}

export interface HSub {
  id: string;
  name: string;
  purpose: string;
  icon: string;
  lane: Lane | 'any';
  scope: SubagentScope;
  kind: SubagentKind;
  wallSafe: boolean;
  ownerAgentId?: string;
  usedBy: string[];
  planned: boolean;
}

/**
 * The crew as the map needs it. Subscribes only to structure and live job counts (strings),
 * so the map doesn't re-render when cost counters tick.
 */
export function useHarmonyData(showFuture: boolean): { agents: HAgent[]; subs: HSub[] } {
  const agentsKey = useStore((s) => agentsKeyOf(s.sim.agents));
  const subsKey = useStore((s) => subsKeyOf(s.sim.subagents));
  const countsKey = useStore((s) => activeCountsKey(s.sim));

  const base = useMemo(() => {
    const { agents, subagents } = useStore.getState().sim;
    const shownAgents = agents.filter((a) => a.status !== 'retired' && (showFuture || a.status !== 'planned'));
    const shownIds = new Set(shownAgents.map((a) => a.id));
    const mappedSubs: HSub[] = subagents
      .filter((s) => showFuture || s.status !== 'planned')
      .filter((s) => s.lane === 'any' || s.usedBy.some((id) => shownIds.has(id)) || (s.ownerAgentId !== undefined && shownIds.has(s.ownerAgentId)))
      .map((s) => ({
        id: s.id,
        name: s.name,
        purpose: s.purpose,
        icon: s.icon,
        lane: s.lane,
        scope: s.scope,
        kind: s.kind,
        wallSafe: s.wallSafe,
        ownerAgentId: s.ownerAgentId,
        usedBy: s.usedBy.filter((id) => shownIds.has(id)),
        planned: s.status === 'planned',
      }));
    return { shownAgents, mappedSubs };
    // agentsKey / subsKey capture every structural change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentsKey, subsKey, showFuture]);

  const agents = useMemo<HAgent[]>(() => {
    const counts = parseCounts(countsKey);
    return base.shownAgents.map((a) => ({
      id: a.id,
      name: a.name,
      pitchName: a.pitchName,
      mission: a.mission,
      icon: a.icon,
      lane: a.lane,
      phase: a.phase,
      status: a.status,
      fill: agentFill(a),
      subagentIds: a.subagentIds,
      active: counts[a.id] ?? 0,
      planned: a.status === 'planned',
    }));
  }, [base, countsKey]);

  return { agents, subs: base.mappedSubs };
}
