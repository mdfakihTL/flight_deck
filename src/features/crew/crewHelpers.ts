import type { SimState } from '../../domain/engine/state';
import { ERAS } from '../../domain/era';
import { stepById } from '../../domain/pipeline';
import { hashSeed, nextRandom } from '../../domain/rng';
import type { Agent, AgentStats, Lane, ModelProvider, ModelTier, Subagent, SubagentKind, SubagentScope } from '../../domain/types';
import { laneVar } from '../../ui/colors';

/** Helpers shared by the Crew screens (map, cards, detail, subagents). */

export const PROVIDER_INFO: Record<ModelProvider, { label: string; plain: string }> = {
  'bedrock-india': {
    label: 'Amazon Bedrock (India profile)',
    plain: 'Runs inside TLE’s own AWS account and stays in India (Mumbai and Hyderabad). The global profile is blocked.',
  },
  'open-webui': {
    label: 'TLE’s Open WebUI',
    plain: 'Runs on Gemini in TLE’s own Open WebUI, called by FlightDeck’s server only. What it reads leaves India, so personal details are removed first.',
  },
  'ai-api': {
    label: 'AI API via ask_ai()',
    plain: 'A third-party AI API behind one function, ask_ai(). It needs a security sign-off, because code snippets leave TLE’s AWS account.',
  },
  none: { label: 'No model: plain rules', plain: 'Plain code with fixed rules. It works whether or not a model follows instructions.' },
};

export const TIER_INFO: Record<ModelTier, { label: string; plain: string }> = {
  fast: { label: 'Fast', plain: 'Short, cheap tasks: sorting, summaries, plain-word rewrites.' },
  balanced: { label: 'Balanced', plain: 'Everyday thinking: research, specs, code with tests.' },
  deep: { label: 'Deep', plain: 'Hard judgement: architecture, and checking other agents’ work.' },
};

export const KIND_INFO: Record<SubagentKind, { label: string; plain: string }> = {
  ai: { label: 'AI', plain: 'Uses a model' },
  rules: { label: 'Plain rules', plain: 'Fixed code, no model' },
  tool: { label: 'Tool', plain: 'Wraps a tool or system' },
};

export const SCOPE_INFO: Record<SubagentScope, { label: string; plain: string }> = {
  shared: { label: 'Shared by everyone', plain: 'A common service every agent can call.' },
  restricted: { label: 'Restricted to some', plain: 'Only the agents on its list may call it.' },
  exclusive: { label: 'Exclusive to one agent', plain: 'Belongs to one main agent.' },
};

export function isLiveAgent(a: Pick<Agent, 'status'>): boolean {
  return a.status !== 'planned' && a.status !== 'retired';
}

/** Theme-aware fill for an agent: seeded agents follow their lane; built or imported ones keep their own colour. */
export function agentFill(a: Pick<Agent, 'lane' | 'color' | 'source'>): string {
  return a.source === 'seed' ? laneVar(a.lane) : a.color;
}

export interface PhaseInfo {
  phase: 1 | 2 | 3;
  label: string;
  when: string;
}

export function phaseInfo(phase: 1 | 2 | 3): PhaseInfo {
  const era = ERAS.find((e) => e.phase === phase) ?? ERAS[0];
  return { phase, label: `Phase ${phase}`, when: era.when };
}

/** What an agent never sees because of the walls between lanes (in plain words). */
export function wallHiddenFor(agent: Pick<Agent, 'lane' | 'id'>): string[] {
  const byLane: Record<Lane, string[]> = {
    business: ['Code diffs and the Coding agent’s reasoning', 'Hidden acceptance tests (QA owns them)'],
    build: ['Hidden acceptance tests: code is never written just to pass them', 'QA’s test evidence before it is finished'],
    test: ['The Coding agent’s prompts and reasoning, so checks stay unbiased', 'Write access to product code'],
    uat: ['Code, prompts and the hidden tests: only the UAT build and plain scenarios'],
    platform: ['Lane-private work: it sees summaries, configuration and logs only'],
  };
  const list = byLane[agent.lane];
  return agent.id === 'coding' ? [...list, 'Production: its workspace has the story branch only'] : list;
}

/** Live job counts per agent, as a compact string so a subscription only re-renders when a count changes. */
export function activeCountsKey(sim: Pick<SimState, 'requests'>): string {
  const counts: Record<string, number> = {};
  for (const r of sim.requests) {
    if (r.status === 'closed' || r.status === 'not_taken' || r.stepState !== 'working') continue;
    const step = stepById(r.stepId);
    if (step.kind !== 'agent' || (r.stepId === 'build' && r.buildWay === 'A')) continue;
    for (const id of step.agentIds ?? []) counts[id] = (counts[id] ?? 0) + 1;
  }
  return Object.keys(counts)
    .sort()
    .map((k) => `${k}:${counts[k]}`)
    .join(',');
}

export function parseCounts(key: string): Record<string, number> {
  const out: Record<string, number> = {};
  if (!key) return out;
  for (const part of key.split(',')) {
    const [id, n] = part.split(':');
    if (id) out[id] = Number(n) || 0;
  }
  return out;
}

export function activeCountFor(sim: Pick<SimState, 'requests'>, agentId: string): number {
  return parseCounts(activeCountsKey(sim))[agentId] ?? 0;
}

/** Structure-only fingerprint of the crew (ignores the cost counters that change every tick). */
export function agentsKeyOf(agents: Agent[]): string {
  return agents.map((a) => `${a.id}|${a.status}|${a.lane}|${a.phase}|${a.icon}|${a.name}|${a.source}|${a.color}|${a.subagentIds.join('.')}`).join(';');
}

export function subsKeyOf(subs: Subagent[]): string {
  return subs.map((s) => `${s.id}|${s.status}|${s.scope}|${s.lane}|${s.ownerAgentId ?? ''}|${s.usedBy.join('.')}|${s.icon}`).join(';');
}

/** A made-up but steady 14-day spend history for an agent (₹ per day). */
export function synthHistory(agentId: string, monthCost: number, days = 14): number[] {
  const perDay = monthCost > 0 ? monthCost / 18 : 0;
  let seed = hashSeed(agentId);
  const out: number[] = [];
  for (let d = 0; d < days; d += 1) {
    const r = nextRandom(seed);
    seed = r.seed;
    const weekend = d % 7 === 5 || d % 7 === 6;
    out.push(Math.round(perDay * (weekend ? 0.55 : 1) * (0.7 + r.value * 0.6)));
  }
  return out;
}

export function costTone(ratio: number): string {
  if (ratio >= 1) return 'var(--bad)';
  if (ratio >= 0.8) return 'var(--serious)';
  if (ratio >= 0.5) return 'var(--warn)';
  return 'var(--good)';
}

export function pctText(v: number): string {
  return `${Math.round(v * 100)}%`;
}

/** Trust is earned from evidence: none before the first job, unless it was given some. */
export function isRated(agent: Pick<Agent, 'trust' | 'stats'>): boolean {
  return agent.stats.jobsDone > 0 || agent.trust > 0;
}

/** A rate, or a dash while the agent has no measured jobs (0% would read as "always wrong"). */
export function measuredPct(stats: Pick<AgentStats, 'jobsDone' | 'readbackMatch' | 'firstPass'>, key: 'readbackMatch' | 'firstPass'): string {
  return stats.jobsDone > 0 ? pctText(stats[key]) : '–';
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}
