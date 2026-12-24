import { type SimState, STATE_VERSION } from '../domain/engine/state';
import { DEFAULT_PERMISSIONS } from '../domain/roles';
import type { Agent, AgentStats, DeptBudget, ModelChoice, OrgBudget, Subagent } from '../domain/types';
import { SEED_AGENTS } from './agents';
import { DEPARTMENTS } from './org';
import { SEED_SUBAGENTS } from './subagents';

/**
 * Where FlightDeck starts when the demo data is off (src/config/demoData.ts): nothing made up.
 * It keeps what is real or is a rule of the app: the agents' designs, who may do what, the ₹175 per million
 * tokens rate and the ₹1,000 a day agent ceiling. Everything that would be a record (requests, approvals,
 * spend, history, lessons, the project graph) starts empty.
 */

/** The agents that work the pipeline on FlightDeck's server. Whether each is paused or resting comes from there. Every other agent is still a design. */
export const RUNNING_AGENT_IDS: ReadonlySet<string> = new Set(['intake', 'requirements', 'uxui', 'specs', 'devops', 'coding', 'testing', 'context-agent']);

/** What runs today, whatever the Blueprint plans: one model in TLE's Open WebUI, called by FlightDeck's server. */
const RUNS_ON = 'Gemini 3.8 Flash';
const modelIn = (id: string, tier: ModelChoice['tier']): ModelChoice => ({ provider: 'open-webui', model: RUNS_ON, tier, note: `Its own agent in Open WebUI: ${id}. The Blueprint plans Claude on Bedrock in India.` });

const NO_STATS: AgentStats = { jobsDone: 0, readbackMatch: 0, firstPass: 0, avgMinutes: 0, costToday: 0, costMonth: 0, tokensMonth: 0, active: 0 };

function liveAgents(): Agent[] {
  return SEED_AGENTS.map((a) => {
    const runs = RUNNING_AGENT_IDS.has(a.id);
    return { ...a, status: runs ? ('live' as const) : ('planned' as const), trust: 0, stats: NO_STATS, ...(runs ? { model: modelIn(`fd-${a.id}`, a.model.tier) } : {}) };
  });
}

/** Which subagents really run is the server's to say; until it does, none claims to. */
function liveSubagents(agents: readonly Agent[]): Subagent[] {
  return SEED_SUBAGENTS.map((s) => {
    const usedBy = agents.filter((a) => a.status === 'live' && a.subagentIds.includes(s.id)).map((a) => a.id);
    return { ...s, usedBy, status: 'planned' as const, callsMonth: 0, costPerCall: 0, ...(s.model && usedBy.length ? { model: modelIn(`fd-sub-${s.id}`, s.model.tier) } : {}) };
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
