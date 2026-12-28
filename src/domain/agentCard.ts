import { z } from 'zod';
import { MAX_DAILY_CEILING } from './budget';
import type { Agent, Subagent } from './types';

/**
 * Agent cards: the one format every team member uses to describe the agent they build.
 * Paste or upload a card in the Hangar and the agent appears on the floor, as a draft,
 * with its subagents, budget and readback contract. See AGENT_CARDS.md.
 */

export const CARD_VERSION = '1.0';

const lane = z.enum(['business', 'build', 'test', 'uat', 'platform']);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a colour like #0EA5E9');
const slug = z.string().regex(/^[a-z][a-z0-9-]{1,40}$/, 'Use lowercase letters, numbers and dashes, like ux-ui');

const subagentSchema = z.object({
  id: slug,
  name: z.string().min(2),
  purpose: z.string().min(5),
  kind: z.enum(['ai', 'rules', 'tool']).default('ai'),
  scope: z.enum(['shared', 'restricted', 'exclusive']).default('exclusive'),
  wallSafe: z.boolean().default(false),
  tools: z.array(z.string()).default([]),
  icon: z.string().default('puzzle'),
});

export const agentCardSchema = z.object({
  cardVersion: z.string().default(CARD_VERSION),
  agent: z.object({
    id: slug,
    name: z.string().min(2, 'Give the agent a name'),
    pitchName: z.string().optional(),
    mission: z.string().min(10, 'Say in one sentence what the agent does'),
    lane,
    phase: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(1),
    owner: z.string().min(2, 'Who owns this agent?'),
    icon: z.string().default('bot'),
    color: hex.default('#F59E0B'),
    artifactUrl: z.string().url('artifactUrl must be a full link').optional(),
  }),
  brain: z
    .object({
      provider: z.enum(['bedrock-india', 'ai-api', 'open-webui', 'none']).default('bedrock-india'),
      model: z.string().min(2).default('Claude Sonnet 5.5'),
      tier: z.enum(['fast', 'balanced', 'deep']).default('balanced'),
      note: z.string().optional(),
    })
    .default({}),
  work: z.object({
    starts: z.array(z.string()).min(1, 'Say what starts the agent'),
    reads: z.array(z.string()).default([]),
    writes: z.array(z.string()).default([]),
    handsTo: z.array(z.string()).default([]),
    never: z.array(z.string()).min(1, 'List at least one thing the agent must never do'),
  }),
  crew: z
    .object({
      uses: z.array(z.string()).default([]),
      brings: z.array(subagentSchema).default([]),
    })
    .default({}),
  contextPack: z.array(z.string()).default([]),
  commands: z.array(z.string()).default([]),
  budget: z
    .object({
      dailyCeiling: z.number().min(0).max(MAX_DAILY_CEILING).default(1000),
      perJobCap: z.number().min(0).max(5000).default(150),
    })
    .default({}),
  readback: z
    .object({
      inputs: z.array(z.string()).default([]),
      outputs: z.array(z.string()).default([]),
    })
    .default({}),
  evals: z
    .object({
      readbackMatch: z.number().min(0).max(1).optional(),
      firstPass: z.number().min(0).max(1).optional(),
      pastRequestsReplayed: z.number().int().min(0).optional(),
    })
    .default({}),
});

export type AgentCard = z.infer<typeof agentCardSchema>;

export interface CardParseOk {
  ok: true;
  card: AgentCard;
  agent: Agent;
  newSubagents: Subagent[];
  warnings: string[];
}

export interface CardParseFail {
  ok: false;
  errors: string[];
}

export function parseAgentCardText(text: string, ctx: CardContext): CardParseOk | CardParseFail {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { ok: false, errors: [`This is not valid JSON: ${msg}`] };
  }
  return parseAgentCard(raw, ctx);
}

export interface CardContext {
  existingAgentIds: string[];
  existingSubagentIds: string[];
  knownCommandIds: string[];
  now: number;
}

export function parseAgentCard(raw: unknown, ctx: CardContext): CardParseOk | CardParseFail {
  const parsed = agentCardSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => `${i.path.join('.') || 'card'}: ${i.message}`),
    };
  }
  const card = parsed.data;
  const errors: string[] = [];
  const warnings: string[] = [];
  if (ctx.existingAgentIds.includes(card.agent.id)) {
    errors.push(`agent.id: an agent called “${card.agent.id}” is already on the floor. Pick another id or retire the old one.`);
  }
  const unknownSubs = card.crew.uses.filter((id) => !ctx.existingSubagentIds.includes(id));
  if (unknownSubs.length) warnings.push(`Unknown subagents skipped: ${unknownSubs.join(', ')}.`);
  const unknownCmds = card.commands.filter((id) => !ctx.knownCommandIds.includes(id));
  if (unknownCmds.length) warnings.push(`Commands not in the catalogue will be blocked and sent to L3: ${unknownCmds.join(', ')}.`);
  if (card.agent.lane === 'test' && card.crew.uses.includes('coding-engine')) {
    errors.push('crew.uses: a test-lane agent can’t use the Coding Engine (walls: the test lane never writes product code).');
  }
  if (card.budget.dailyCeiling > 1000) warnings.push('Daily ceiling is above the ₹1,000 company default; Finance will be asked.');
  if (errors.length) return { ok: false, errors };

  const newSubagents: Subagent[] = card.crew.brings.map((s) => ({
    id: s.id,
    name: s.name,
    purpose: s.purpose,
    icon: s.icon,
    kind: s.kind,
    scope: s.scope,
    lane: card.agent.lane,
    wallSafe: s.wallSafe,
    ownerAgentId: s.scope === 'exclusive' ? card.agent.id : undefined,
    usedBy: [card.agent.id],
    tools: s.tools,
    callsMonth: 0,
    costPerCall: 0,
    phase: card.agent.phase,
    version: 'v1.0',
    status: 'draft',
  }));

  const readbackMatch = card.evals.readbackMatch ?? 0;
  const firstPass = card.evals.firstPass ?? 0;
  const agent: Agent = {
    id: card.agent.id,
    name: card.agent.name,
    pitchName: card.agent.pitchName,
    mission: card.agent.mission,
    lane: card.agent.lane,
    phase: card.agent.phase,
    status: 'draft',
    icon: card.agent.icon,
    color: card.agent.color,
    model: { provider: card.brain.provider, model: card.brain.model, tier: card.brain.tier, note: card.brain.note },
    starts: card.work.starts,
    reads: card.work.reads,
    writes: card.work.writes,
    handsTo: card.work.handsTo,
    never: card.work.never,
    subagentIds: [...card.crew.uses.filter((id) => ctx.existingSubagentIds.includes(id)), ...newSubagents.map((s) => s.id)],
    contextPack: card.contextPack,
    commandIds: card.commands,
    budget: { dailyCeiling: card.budget.dailyCeiling, perJobCap: card.budget.perJobCap },
    stats: {
      jobsDone: card.evals.pastRequestsReplayed ?? 0,
      readbackMatch,
      firstPass,
      avgMinutes: 0,
      costToday: 0,
      costMonth: 0,
      tokensMonth: 0,
      active: 0,
    },
    trust: Math.round(100 * (0.5 * readbackMatch + 0.5 * firstPass) * 0.6),
    ownerId: card.agent.owner,
    version: 'v1.0',
    awsRole: `agent-${card.agent.id}-role`,
    dept: 'tech',
    source: 'imported',
    artifactUrl: card.agent.artifactUrl,
    createdAt: ctx.now,
  };
  return { ok: true, card, agent, newSubagents, warnings };
}

/** Turn an agent on the floor back into a card (download, share, review). */
export function agentToCard(agent: Agent, subs: Subagent[]): AgentCard {
  const brings = subs
    .filter((s) => s.scope === 'exclusive' && s.ownerAgentId === agent.id)
    .map((s) => ({ id: s.id, name: s.name, purpose: s.purpose, kind: s.kind, scope: s.scope, wallSafe: s.wallSafe, tools: s.tools, icon: s.icon }));
  const broughtIds = new Set(brings.map((b) => b.id));
  return {
    cardVersion: CARD_VERSION,
    agent: {
      id: agent.id,
      name: agent.name,
      pitchName: agent.pitchName,
      mission: agent.mission,
      lane: agent.lane,
      phase: agent.phase,
      owner: agent.ownerId,
      icon: agent.icon,
      color: agent.color,
      artifactUrl: agent.artifactUrl,
    },
    brain: { provider: agent.model.provider, model: agent.model.model, tier: agent.model.tier, note: agent.model.note },
    work: { starts: agent.starts, reads: agent.reads, writes: agent.writes, handsTo: agent.handsTo, never: agent.never },
    crew: { uses: agent.subagentIds.filter((id) => !broughtIds.has(id)), brings },
    contextPack: agent.contextPack,
    commands: agent.commandIds,
    budget: { ...agent.budget },
    readback: { inputs: agent.reads, outputs: agent.writes },
    evals: { readbackMatch: agent.stats.readbackMatch, firstPass: agent.stats.firstPass, pastRequestsReplayed: agent.stats.jobsDone },
  };
}

/** A filled-in example teams can copy. */
export const CARD_TEMPLATE: AgentCard = {
  cardVersion: CARD_VERSION,
  agent: {
    id: 'a11y-checker',
    name: 'Accessibility Checker',
    pitchName: undefined,
    mission: 'Checks every changed screen with a keyboard and a screen reader, and files a JIRA bug for anything that fails.',
    lane: 'test',
    phase: 3,
    owner: 'Your name (bot whisperer)',
    icon: 'accessibility',
    color: '#10B981',
    artifactUrl: undefined,
  },
  brain: { provider: 'bedrock-india', model: 'Claude Haiku 5.5', tier: 'fast', note: 'Checker: different model from the builders' },
  work: {
    starts: ['A deploy reaches dev and the change touches a screen'],
    reads: ['Approved mockup', 'Changed screens in dev', 'Accessibility rules (WCAG 2.2 AA)'],
    writes: ['Accessibility report with evidence', 'JIRA bugs for failures', 'Case file note'],
    handsTo: ['The builder (bugs)', 'QA (H5 evidence)'],
    never: ['Writes product code', 'Marks a screen accessible with a skipped check'],
  },
  crew: {
    uses: ['pii-shield', 'plain-writer', 'kg-navigator'],
    brings: [
      { id: 'axe-runner', name: 'Axe Runner', purpose: 'Runs axe and keyboard-only walkthroughs on each changed screen and keeps screenshots as evidence.', kind: 'tool', scope: 'exclusive', wallSafe: false, tools: ['axe-core', 'Playwright'], icon: 'scan-eye' },
    ],
  },
  contextPack: ['Approved mockup', 'Screens changed (from the code map)', 'Past accessibility bugs'],
  commands: ['run_sandbox_tests', 'file_jira_bug'],
  budget: { dailyCeiling: 300, perJobCap: 25 },
  readback: { inputs: ['build id', 'screens changed', 'mockup version'], outputs: ['report v1', 'bugs filed'] },
  evals: { readbackMatch: 0.92, firstPass: 0.86, pastRequestsReplayed: 25 },
};
