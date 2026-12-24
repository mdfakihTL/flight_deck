import type { SimState } from '../../domain/engine/state';
import type { Agent, AgentStats, CaseMessage, RequestItem, Subagent } from '../../domain/types';
import type { Floor, OneRequest } from '../../integrations/floorShapes';

/** Puts what the server says into the state every screen reads. Pure: what only this browser knows stays as it is. */

const orderOf = (m: CaseMessage): number => Number(m.id.replace(/\D/g, '')) || 0;

/** The list brings only the last messages of a request; a case file somebody opened keeps the ones before. */
export function mergeMessages(had: readonly CaseMessage[], got: readonly CaseMessage[]): CaseMessage[] {
  const all = new Map([...had, ...got].map((m) => [m.id, m]));
  return [...all.values()].sort((a, b) => orderOf(a) - orderOf(b));
}

const withHistory = (had: RequestItem | undefined, got: RequestItem): RequestItem => (had ? { ...got, messages: mergeMessages(had.messages, got.messages) } : got);

/** Trust is earned from evidence, with the same weights as on the demo floor. None before the first job. */
const trustOf = (s: AgentStats): number => (s.jobsDone > 0 ? Math.round(100 * (0.45 * s.readbackMatch + 0.4 * s.firstPass + 0.15 * Math.min(1, s.jobsDone / 120))) : 0);

function mergeAgents(agents: readonly Agent[], floor: Floor): Agent[] {
  const got = new Map(floor.agents.map((a) => [a.id, a]));
  return agents.map((a) => {
    const f = got.get(a.id);
    return f ? { ...a, status: f.status, trust: trustOf(f.stats), stats: f.stats, budget: { dailyCeiling: f.dailyCeiling, perJobCap: f.perJobCap ?? a.budget.perJobCap } } : a;
  });
}

function mergeSubagents(subagents: readonly Subagent[], floor: Floor): Subagent[] {
  const got = new Map(floor.subagents.map((s) => [s.id, s]));
  return subagents.map((s) => {
    const f = got.get(s.id);
    return f ? { ...s, status: f.live ? 'live' : 'planned', callsMonth: f.callsMonth, costPerCall: f.costPerCall } : s;
  });
}

export function mergeFloor(sim: SimState, floor: Floor, now: number): SimState {
  const had = new Map(sim.requests.map((r) => [r.id, r]));
  return {
    ...sim, now, requests: floor.requests.map((r) => withHistory(had.get(r.id), r)), agents: mergeAgents(sim.agents, floor), subagents: mergeSubagents(sim.subagents, floor),
    budgets: floor.budgets.length ? floor.budgets : sim.budgets, org: floor.org, feed: floor.feed, audit: floor.audit, auditCounts: floor.auditCounts, names: { ...sim.names, ...floor.names },
  };
}

/** One request as the server knows it now. */
export function mergeRequest(sim: SimState, one: OneRequest, now: number): SimState {
  const had = sim.requests.find((r) => r.id === one.request.id);
  const next = withHistory(had, one.request);
  return { ...sim, now, requests: had ? sim.requests.map((r) => (r.id === next.id ? next : r)) : [next, ...sim.requests], names: { ...sim.names, ...one.names } };
}
