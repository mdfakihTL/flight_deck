import type { Agent, Lane, Subagent } from './types';

/**
 * Rules for sharing subagents between main agents.
 *
 * Gap filled: the team decided on main agents plus subagents that can be shared or exclusive,
 * and the jury asked for walls between lanes. Nothing said how the two fit. FlightDeck's rules:
 *  1. Subagents hold no memory of their own; they work from the caller's context pack.
 *  2. A shared subagent ('any' lane, wall-safe) can be used by every agent.
 *  3. A restricted subagent can be used by the agents on its list; across a wall only if wall-safe.
 *  4. An exclusive subagent belongs to one main agent.
 *  5. A lane-private subagent (not wall-safe) never crosses a wall, eg the Hidden Test Writer
 *     never serves the Coding agent.
 */

export interface ShareCheck {
  ok: boolean;
  reason: string;
  wall?: boolean;
}

export function canUseSubagent(sub: Subagent, agent: Pick<Agent, 'id' | 'lane' | 'name'>): ShareCheck {
  // The wall comes first: no change of scope can let lane-private work cross it.
  if (!sub.wallSafe && sub.lane !== 'any' && sub.lane !== agent.lane) {
    return {
      ok: false,
      wall: true,
      reason: `Wall rule: ${sub.name} works inside the ${laneWord(sub.lane)} lane and holds lane-private work. It can’t serve the ${agent.name} agent in the ${laneWord(agent.lane)} lane.`,
    };
  }
  if (sub.scope === 'exclusive' && sub.ownerAgentId && sub.ownerAgentId !== agent.id) {
    return { ok: false, reason: `${sub.name} is exclusive to one agent. Make a copy, or change its scope first.` };
  }
  if (sub.lane !== 'any' && sub.lane !== agent.lane) {
    return { ok: true, reason: `Crosses from the ${laneWord(sub.lane)} lane, allowed because it is stateless and reads only finished work.` };
  }
  return { ok: true, reason: 'Allowed.' };
}

export function laneWord(lane: Lane | 'any'): string {
  const words: Record<Lane | 'any', string> = {
    business: 'Business',
    build: 'Build',
    test: 'Test',
    uat: 'UAT',
    platform: 'Platform',
    any: 'shared',
  };
  return words[lane];
}

/** Attach a subagent to an agent (both sides updated), refusing what the rules forbid. */
export function attachSubagent(
  agents: Agent[],
  subs: Subagent[],
  subId: string,
  agentId: string,
): { agents: Agent[]; subs: Subagent[]; check: ShareCheck } {
  const sub = subs.find((s) => s.id === subId);
  const agent = agents.find((a) => a.id === agentId);
  if (!sub || !agent) return { agents, subs, check: { ok: false, reason: 'Not found.' } };
  const check = canUseSubagent(sub, agent);
  if (!check.ok) return { agents, subs, check };
  const nextSubs = subs.map((s) => (s.id === subId ? { ...s, usedBy: Array.from(new Set([...s.usedBy, agentId])) } : s));
  const nextAgents = agents.map((a) =>
    a.id === agentId ? { ...a, subagentIds: Array.from(new Set([...a.subagentIds, subId])) } : a,
  );
  return { agents: nextAgents, subs: nextSubs, check };
}

export function detachSubagent(
  agents: Agent[],
  subs: Subagent[],
  subId: string,
  agentId: string,
): { agents: Agent[]; subs: Subagent[] } {
  return {
    subs: subs.map((s) => (s.id === subId ? { ...s, usedBy: s.usedBy.filter((id) => id !== agentId) } : s)),
    agents: agents.map((a) => (a.id === agentId ? { ...a, subagentIds: a.subagentIds.filter((id) => id !== subId) } : a)),
  };
}

export type TrustRank = 'Rookie' | 'Cadet' | 'Pilot' | 'Captain';

/** Trust is earned from evidence and informs which L1 switches owners may turn on. It never lowers an approval level. */
export function trustScore(stats: Pick<Agent['stats'], 'readbackMatch' | 'firstPass' | 'jobsDone'>): number {
  const experience = Math.min(1, stats.jobsDone / 120);
  return Math.round(100 * (0.45 * stats.readbackMatch + 0.4 * stats.firstPass + 0.15 * experience));
}

export function trustRank(trust: number): TrustRank {
  if (trust >= 85) return 'Captain';
  if (trust >= 70) return 'Pilot';
  if (trust >= 50) return 'Cadet';
  return 'Rookie';
}

/** Agent lifecycle for anything built in the Hangar: no agent goes live untested. */
export const LIFECYCLE: { id: Agent['status']; label: string; plain: string }[] = [
  { id: 'draft', label: 'Draft', plain: 'Being designed. Runs nothing.' },
  { id: 'trial', label: 'Trial', plain: 'Replays 20–30 finished requests in a sandbox. Scored against what really happened.' },
  { id: 'shadow', label: 'Shadow', plain: 'Works on live requests but only suggests; people see its output side by side.' },
  { id: 'live', label: 'Live', plain: 'Does the work, under the same gates, levels and budgets as every agent.' },
  { id: 'retired', label: 'Retired', plain: 'Kept for history. Its cards and case-file entries stay readable.' },
];

/** Builders and checkers must not share blind spots: a checker on the builder's exact model is flagged. */
export function checkerModelWarning(checkerLane: Lane, checkerModel: string, builderModels: string[]): string | null {
  if (checkerLane !== 'test') return null;
  if (builderModels.includes(checkerModel)) {
    return 'This checker uses the same model as a builder. Use a different model, or at least different settings, so they don’t share blind spots.';
  }
  return null;
}
