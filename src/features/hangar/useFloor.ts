import { useMemo } from 'react';
import type { CardContext } from '../../domain/agentCard';
import type { Subagent } from '../../domain/types';
import { useStore } from '../../store/useStore';
import { KNOWN_COMMAND_IDS } from './draft';

export interface FloorIds {
  agentIds: string[];
  subagents: Subagent[];
  subIds: string[];
  /** Models of live build-lane agents (checkers should not share them). */
  builderModels: string[];
  ctx: CardContext;
}

/**
 * What the Hangar needs from the floor, without re-rendering on every clock tick:
 * agents change their stats constantly, so only their ids and models are watched.
 */
export function useFloorIds(): FloorIds {
  const agentSig = useStore((s) => s.sim.agents.map((a) => a.id).join('|'));
  const subagents = useStore((s) => s.sim.subagents);
  const builderSig = useStore((s) =>
    s.sim.agents
      .filter((a) => a.lane === 'build' && a.status !== 'planned' && a.status !== 'draft')
      .map((a) => a.model.model)
      .join('|'),
  );
  return useMemo(() => {
    const agentIds = agentSig ? agentSig.split('|') : [];
    const subIds = subagents.map((s) => s.id);
    const ctx: CardContext = { existingAgentIds: agentIds, existingSubagentIds: subIds, knownCommandIds: KNOWN_COMMAND_IDS, now: 0 };
    return { agentIds, subagents, subIds, builderModels: builderSig ? Array.from(new Set(builderSig.split('|'))) : [], ctx };
  }, [agentSig, subagents, builderSig]);
}
