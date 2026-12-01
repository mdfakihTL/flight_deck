import { canUseSubagent, type ShareCheck } from '../../domain/crew';
import { eraPhase } from '../../domain/era';
import type { Era, Lane, Subagent } from '../../domain/types';
import { slugify, uniqueId, type AgentDraft, type SubDraft } from './draft';
import { allowedPack } from './packRules';

/** Can the agent being built use this subagent? Planned subagents can't be borrowed yet. */
export function subCheck(sub: Subagent, d: Pick<AgentDraft, 'id' | 'lane' | 'name'>, era: Era): ShareCheck {
  if (sub.status === 'planned' || sub.phase > Math.min(3, eraPhase(era))) {
    return { ok: false, reason: `${sub.name} joins in Phase ${sub.phase}. It can’t be borrowed yet.` };
  }
  return canUseSubagent(sub, { id: d.id, lane: d.lane, name: d.name.trim() || 'new' });
}

/** Changing lane drops subagents the new lane may not use (walls), and says which. */
export function withLane(d: AgentDraft, lane: Lane, subagents: Subagent[], era: Era): { draft: AgentDraft; dropped: string[] } {
  const next = { ...d, lane };
  const dropped: string[] = [];
  const uses = d.uses.filter((id) => {
    const sub = subagents.find((s) => s.id === id);
    const ok = !sub || subCheck(sub, next, era).ok;
    if (!ok && sub) dropped.push(sub.name);
    return ok;
  });
  const contextPack = allowedPack(d.contextPack, lane);
  return { draft: { ...next, uses, contextPack, strictChecker: lane === 'test' ? d.strictChecker : false }, dropped };
}

export function toggleUse(d: AgentDraft, subId: string): AgentDraft {
  return d.uses.includes(subId) ? { ...d, uses: d.uses.filter((x) => x !== subId) } : { ...d, uses: [...d.uses, subId] };
}

export interface NewSubInput {
  name: string;
  purpose: string;
  kind: SubDraft['kind'];
  tools: string;
  wallSafe: boolean;
}

/** Add an exclusive subagent the new agent brings with it (unique id against the floor and the draft). */
export function addBring(d: AgentDraft, input: NewSubInput, takenSubIds: readonly string[]): AgentDraft {
  const taken = [...takenSubIds, ...d.brings.map((b) => b.id)];
  const sub: SubDraft = {
    id: uniqueId(slugify(input.name), taken),
    name: input.name.trim(),
    purpose: input.purpose.trim(),
    kind: input.kind,
    tools: input.tools.split(',').map((t) => t.trim()).filter(Boolean),
    icon: input.kind === 'rules' ? 'list-checks' : input.kind === 'tool' ? 'puzzle' : 'sparkles',
    wallSafe: input.wallSafe,
  };
  return { ...d, brings: [...d.brings, sub] };
}

export function removeBring(d: AgentDraft, id: string): AgentDraft {
  return { ...d, brings: d.brings.filter((b) => b.id !== id) };
}
