import { useMemo } from 'react';
import type { Agent } from '../../domain/types';
import { useStore } from '../../store/useStore';

export type AgentLite = Pick<Agent, 'id' | 'name' | 'icon' | 'lane' | 'color' | 'source' | 'status' | 'phase'>;

/**
 * The crew list without re-rendering on every clock tick: agents' stats change constantly,
 * so only the fields this page draws are watched.
 */
export function useAgentsLite(): AgentLite[] {
  const sig = useStore((s) => s.sim.agents.map((a) => `${a.id}|${a.status}|${a.name}|${a.lane}|${a.icon}|${a.color}`).join(';'));
  return useMemo(
    () => useStore.getState().sim.agents.map(({ id, name, icon, lane, color, source, status, phase }) => ({ id, name, icon, lane, color, source, status, phase })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sig],
  );
}
