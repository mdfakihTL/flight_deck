import { CARD_VERSION, parseAgentCard, type AgentCard, type CardContext, type CardParseOk } from '../../domain/agentCard';
import { scoreCatalogCommand } from '../../domain/levels';
import { COMMANDS, commandById } from '../../data/commands';
import type { Agent, DeptId, Lane, Level, ModelProvider, ModelTier, SubagentKind } from '../../domain/types';

/** One exclusive subagent the new agent brings with it. */
export interface SubDraft {
  id: string;
  name: string;
  purpose: string;
  kind: SubagentKind;
  tools: string[];
  icon: string;
  wallSafe: boolean;
}

/** Everything the Hangar wizard edits. Kept flat so every step is a simple patch. */
export interface AgentDraft {
  templateId: string | null;
  id: string;
  idEdited: boolean;
  name: string;
  icon: string;
  color: string;
  mission: string;
  owner: string;
  dept: DeptId;
  lane: Lane;
  phase: 1 | 2 | 3;
  provider: ModelProvider;
  model: string;
  tier: ModelTier;
  strictChecker: boolean;
  uses: string[];
  brings: SubDraft[];
  contextPack: string[];
  commands: string[];
  dailyCeiling: number;
  perJobCap: number;
  starts: string[];
  writes: string[];
  handsTo: string[];
  never: string[];
}

export const MODELS = ['Claude Haiku 5.5', 'Claude Sonnet 5.5', 'Claude Opus 5.5'] as const;
export const NO_MODEL = 'Plain rules (no model)';
export const COMPANY_CEILING = 1000;

export function slugify(text: string): string {
  const s = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  if (!s) return 'new-agent';
  return /^[a-z]/.test(s) ? s : `a-${s}`;
}

/** base, base-2, base-3 … whichever is free. */
export function uniqueId(base: string, taken: readonly string[]): string {
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

export const BLANK_DRAFT: AgentDraft = {
  templateId: null,
  id: 'new-agent',
  idEdited: false,
  name: '',
  icon: 'bot',
  color: '#257DE0',
  mission: '',
  owner: '',
  dept: 'tech',
  lane: 'build',
  phase: 1,
  provider: 'bedrock-india',
  model: 'Claude Sonnet 5.5',
  tier: 'balanced',
  strictChecker: false,
  uses: ['pii-shield', 'cost-meter'],
  brings: [],
  contextPack: [],
  commands: ['read_code'],
  dailyCeiling: 500,
  perJobCap: 60,
  starts: [],
  writes: [],
  handsTo: [],
  never: [],
};

/** Fill a draft from an agent card (templates and imported cards share one shape). */
export function draftFromCard(card: AgentCard, takenAgents: readonly string[], takenSubs: readonly string[], templateId: string | null): AgentDraft {
  const id = uniqueId(card.agent.id, takenAgents);
  const usedSubIds = [...takenSubs];
  const brings = card.crew.brings.map((b) => {
    const subId = uniqueId(b.id, usedSubIds);
    usedSubIds.push(subId);
    return { id: subId, name: b.name, purpose: b.purpose, kind: b.kind, tools: b.tools, icon: b.icon, wallSafe: b.wallSafe };
  });
  return {
    ...BLANK_DRAFT,
    templateId,
    id,
    idEdited: id !== slugify(card.agent.name),
    name: card.agent.name,
    icon: card.agent.icon,
    color: card.agent.color,
    mission: card.agent.mission,
    owner: '',
    lane: card.agent.lane,
    phase: card.agent.phase,
    provider: card.brain.provider,
    model: card.brain.provider === 'none' ? 'Claude Haiku 5.5' : card.brain.model,
    tier: card.brain.tier,
    strictChecker: card.agent.lane === 'test',
    uses: card.crew.uses,
    brings,
    contextPack: card.contextPack,
    commands: card.commands,
    dailyCeiling: card.budget.dailyCeiling,
    perJobCap: card.budget.perJobCap,
    starts: card.work.starts,
    writes: card.work.writes,
    handsTo: card.work.handsTo,
    never: card.work.never,
  };
}

/** Rename the draft; the id follows the name until someone edits the id by hand. */
export function withName(d: AgentDraft, name: string, takenAgents: readonly string[]): AgentDraft {
  if (d.idEdited) return { ...d, name };
  return { ...d, name, id: uniqueId(slugify(name), takenAgents) };
}

export const PROVIDER_LABEL: Record<ModelProvider, string> = {
  'bedrock-india': 'Bedrock · India',
  'open-webui': 'Open WebUI · TLE',
  'ai-api': 'AI API (ask_ai)',
  none: 'No model',
};

export function modelLabel(d: Pick<AgentDraft, 'provider' | 'model'>): string {
  return d.provider === 'none' ? NO_MODEL : d.model;
}

export function draftToCard(d: AgentDraft): AgentCard {
  return {
    cardVersion: CARD_VERSION,
    agent: {
      id: d.id,
      name: d.name.trim(),
      pitchName: undefined,
      mission: d.mission.trim(),
      lane: d.lane,
      phase: d.phase,
      owner: d.owner.trim(),
      icon: d.icon,
      color: d.color,
      artifactUrl: undefined,
    },
    brain: {
      provider: d.provider,
      model: modelLabel(d),
      tier: d.tier,
      note: d.lane === 'test' && d.strictChecker ? 'Checker: strict settings, different from the builders' : undefined,
    },
    work: { starts: d.starts, reads: d.contextPack, writes: d.writes, handsTo: d.handsTo, never: d.never },
    crew: {
      uses: d.uses,
      brings: d.brings.map((b) => ({ id: b.id, name: b.name, purpose: b.purpose, kind: b.kind, scope: 'exclusive' as const, wallSafe: b.wallSafe, tools: b.tools, icon: b.icon })),
    },
    contextPack: d.contextPack,
    commands: d.commands,
    budget: { dailyCeiling: d.dailyCeiling, perJobCap: d.perJobCap },
    readback: { inputs: d.contextPack, outputs: d.writes },
    evals: {},
  };
}

export type DraftCheck = CardParseOk | { ok: false; errors: string[] };

/** The same checks an imported card gets, plus "your new subagents need their own names". */
export function validateDraft(d: AgentDraft, ctx: CardContext): DraftCheck {
  const extra: string[] = [];
  const seen = new Set<string>();
  for (const b of d.brings) {
    if (ctx.existingSubagentIds.includes(b.id)) extra.push(`crew.brings: a subagent called “${b.id}” already exists. Rename yours.`);
    if (seen.has(b.id)) extra.push(`crew.brings: two of your subagents are both called “${b.id}”.`);
    seen.add(b.id);
  }
  const r = parseAgentCard(draftToCard(d), ctx);
  if (!r.ok) return { ok: false, errors: [...r.errors, ...extra] };
  if (extra.length) return { ok: false, errors: extra };
  return r;
}

/** The agent that goes on the floor: a draft, built here, charged to its department. */
export function agentFromCheck(r: CardParseOk, d: AgentDraft, now: number): Agent {
  return { ...r.agent, source: 'built', status: 'draft', dept: d.dept, createdAt: now, ownerId: d.owner.trim() || r.agent.ownerId };
}

const FIELD_WORDS: Record<string, string> = {
  'agent.id': 'Agent id',
  'agent.name': 'Name',
  'agent.mission': 'Mission',
  'agent.owner': 'Owner',
  'agent.color': 'Colour',
  'agent.artifactUrl': 'Link to the team’s page',
  'work.starts': 'What starts it',
  'work.never': 'Never list',
  'crew.uses': 'Crew',
  'crew.brings': 'Its own subagents',
};

/** "agent.mission: Say in one sentence…" → { field: 'Mission', message: 'Say in one sentence…' } */
export function splitError(error: string): { field: string; message: string } {
  const i = error.indexOf(': ');
  if (i < 0) return { field: 'Card', message: error };
  const path = error.slice(0, i);
  const key = Object.keys(FIELD_WORDS).find((k) => path === k || path.startsWith(`${k}.`));
  return { field: key ? FIELD_WORDS[key] : path, message: error.slice(i + 2) };
}

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
  required: boolean;
}

/** The pre-flight checklist shown on the preview card. */
export function checklist(d: AgentDraft): ChecklistItem[] {
  return [
    { id: 'name', label: 'A name', done: d.name.trim().length >= 2, required: true },
    { id: 'mission', label: 'One-sentence mission', done: d.mission.trim().length >= 10, required: true },
    { id: 'owner', label: 'A named owner', done: d.owner.trim().length >= 2, required: true },
    { id: 'starts', label: 'What starts it', done: d.starts.length > 0, required: true },
    { id: 'never', label: 'At least one “never”', done: d.never.length > 0, required: true },
    { id: 'pii', label: 'PII Shield on board', done: d.uses.includes('pii-shield'), required: false },
    { id: 'pack', label: 'A context pack', done: d.contextPack.length > 0, required: false },
    { id: 'cmds', label: 'Commands chosen', done: d.commands.length > 0, required: false },
  ];
}

export interface Riskiest {
  level: Level;
  label: string;
}

/** The highest approval level among the commands this agent may ask for. Unknown commands count as L3. */
export function riskiest(commandIds: readonly string[]): Riskiest | null {
  let best: Riskiest | null = null;
  for (const id of commandIds) {
    const cmd = commandById(id);
    const level: Level = cmd ? scoreCatalogCommand(cmd).level : 3;
    const label = cmd?.label ?? `${id} (not in the catalogue)`;
    if (!best || level > best.level) best = { level, label };
  }
  return best;
}

export const KNOWN_COMMAND_IDS = COMMANDS.map((c) => c.id);
