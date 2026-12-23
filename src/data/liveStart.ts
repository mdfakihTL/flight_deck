import { type SimState, STATE_VERSION } from '../domain/engine/state';
import { DEFAULT_PERMISSIONS } from '../domain/roles';
import type { Agent, AgentStats, DeptBudget, OrgBudget, Subagent } from '../domain/types';
import { SEED_AGENTS } from './agents';
import { DEPARTMENTS } from './org';
import { SEED_SUBAGENTS } from './subagents';

/**
 * Where FlightDeck starts when the demo data is off (src/config/demoData.ts): nothing made up.
 * It keeps what is real or is a rule of the app: the agents' designs, who may do what, the ₹175 per million
 * tokens rate and the ₹1,000 a day agent ceiling. Everything that would be a record (requests, approvals,
 * spend, history, lessons, the project graph) starts empty.
 */

/** FlightDeck's own agents, which work the live requests through its server. Every other agent is still a design. */
export const RUNNING_AGENT_IDS: ReadonlySet<string> = new Set(['poa', 'architecture', 'testing', 'devops', 'coding']);

/** Helpers the Blueprint gives these agents that nobody has built: they need AWS, a pipeline, a browser or a sandbox, and the live agents have none of those. */
const NOT_BUILT: ReadonlySet<string> = new Set([
  'branch-keeper', 'scan-explainer', 'rollback-keeper', 'portal-filer', 'notifier', 'code-mapper', 'sql-reader', 'test-runner', 'bug-repro', 'build-sandbox', 'build-selfdiff',
]);

const NO_STATS: AgentStats = { jobsDone: 0, readbackMatch: 0, firstPass: 0, avgMinutes: 0, costToday: 0, costMonth: 0, tokensMonth: 0, active: 0 };

function liveAgents(): Agent[] {
  return SEED_AGENTS.map((a) => {
    const runs = RUNNING_AGENT_IDS.has(a.id);
    return { ...a, status: runs ? ('live' as const) : ('planned' as const), trust: 0, stats: NO_STATS, subagentIds: runs ? a.subagentIds.filter((id) => !NOT_BUILT.has(id)) : a.subagentIds };
  });
}

function liveSubagents(agents: readonly Agent[]): Subagent[] {
  return SEED_SUBAGENTS.map((s) => {
    const usedBy = agents.filter((a) => a.status === 'live' && a.subagentIds.includes(s.id)).map((a) => a.id);
    return { ...s, usedBy, status: s.status === 'draft' ? 'draft' : usedBy.length ? 'live' : 'planned' };
  });
}

function emptyBudgets(): DeptBudget[] {
  return DEPARTMENTS.map((d) => ({ dept: d.id, monthly: 0, spentMTD: 0, policy: 'ask_head' as const, requestCap: 0, daily: [] }));
}

const EMPTY_ORG: OrgBudget = { monthlyCap: 0, ratePerMTokens: 175, agentDailyCeiling: 1000, platformMonthly: 0, platformSpentMTD: 0 };

export function liveStart(now: number): SimState {
  const agents = liveAgents();
  return {
    version: STATE_VERSION,
    era: 'pilot',
    now,
    seed: 1,
    seq: 0,
    requests: [],
    agents,
    subagents: liveSubagents(agents),
    commandRequests: [],
    budgets: emptyBudgets(),
    org: EMPTY_ORG,
    switches: {},
    automations: [],
    perms: DEFAULT_PERMISSIONS,
    lessons: [],
    tableCards: [],
    repos: [],
    graph: { nodes: [], edges: [] },
    audit: [],
    feed: [],
    nightCounter: { since: 0, agentSteps: 0, messages: 0, cost: 0 },
  };
}
