import { deptById } from '../../../data/org';
import { displayName } from '../../../data/people';
import { DEMO_DATA } from '../../../config/demoData';
import { endedEarly, type Ending } from '../../../domain/ended';
import { integrationMode } from '../../../domain/era';
import { STEPS, stepById } from '../../../domain/pipeline';
import { fmtDuration } from '../../../domain/time';
import type { Artifact, ArtifactKind, Era, GateId, RequestItem, StepId } from '../../../domain/types';

/** Small, pure helpers shared by the board, the case file and the approvals list. */

export function isClosed(r: Pick<RequestItem, 'status'>): boolean {
  return r.status === 'closed' || r.status === 'not_taken';
}

export function isOverdue(r: Pick<RequestItem, 'status' | 'dueAt'>, now: number): boolean {
  return !isClosed(r) && r.dueAt < now;
}

/** "in 3 d", "late 2 d", "Done"; a dash for one that ended before it went live. */
export function dueText(r: Ending & Pick<RequestItem, 'dueAt'>, now: number): { text: string; late: boolean } {
  if (endedEarly(r)) return { text: '–', late: false };
  if (isClosed(r)) return { text: 'Done', late: false };
  if (r.dueAt < now) return { text: `Late ${fmtDuration(now - r.dueAt)}`, late: true };
  return { text: `in ${fmtDuration(r.dueAt - now)}`, late: false };
}

export function deptName(id: RequestItem['dept']): string {
  return deptById(id).name;
}

export function personName(id: string | undefined): string {
  if (!id) return 'Someone';
  return displayName(id);
}

export function firstName(id: string | undefined): string {
  return personName(id).split(' ')[0] ?? 'Someone';
}

export function stepIndex(id: StepId): number {
  return STEPS.findIndex((s) => s.id === id);
}

/** 0–1 progress of the current agent (or Way A) step. */
export function stepProgress(r: Pick<RequestItem, 'workPlanned' | 'workLeft'>): number {
  if (r.workPlanned <= 0) return 0;
  return Math.min(1, Math.max(0, (r.workPlanned - r.workLeft) / r.workPlanned));
}

export interface KeyChip {
  label: string;
  kind: 'tdrf' | 'jira' | 'story' | 'legacy' | 'native';
  title: string;
  /** Opens the item itself, in its own tab. */
  href?: string;
}

/** The keys a request is known by in this era: TDRF + JIRA while they are in use, FlightDeck keys once native. */
export function keyChips(r: Pick<RequestItem, 'key' | 'jiraKeys' | 'legacyKey' | 'live'>, era: Era): KeyChip[] {
  if (!DEMO_DATA) {
    const jira = r.jiraKeys.map((k): KeyChip => ({ label: k, kind: 'jira', title: `Open ${k} in JIRA`, ...(r.live?.jiraUrls[k] ? { href: r.live.jiraUrls[k] } : {}) }));
    return [{ label: r.key, kind: 'native', title: 'FlightDeck’s number for this request' }, ...jira];
  }
  const native = integrationMode(era) === 'native';
  const chips: KeyChip[] = [];
  if (native) {
    chips.push({ label: r.key, kind: 'native', title: 'FlightDeck owns this record' });
    if (r.legacyKey) chips.push({ label: `was ${r.legacyKey}`, kind: 'legacy', title: 'Old TDRF key still opens this case file (read-only archive)' });
    r.jiraKeys.forEach((k) => chips.push({ label: k, kind: 'story', title: 'Story inside FlightDeck (JIRA retired)' }));
    return chips;
  }
  chips.push({ label: r.key, kind: 'tdrf', title: 'TDRF item, kept in sync' });
  r.jiraKeys.forEach((k) => chips.push({ label: k, kind: 'jira', title: 'JIRA story, linked and kept in sync' }));
  return chips;
}

export interface Signer {
  personaId: string;
  at: number;
  text: string;
}

/**
 * Who signed a gate, read from the case file. DECISION messages either name the gate
 * ("H1 · Open it") or follow Flight Control's "Gate H2 is open" note.
 */
export function signersOf(r: Pick<RequestItem, 'messages' | 'builderId' | 'stepId'>, gate: GateId): Signer[] {
  const out: Signer[] = [];
  let current: GateId | null = null;
  for (const m of r.messages) {
    const open = /Gate (H\d) is open/.exec(m.text);
    if (m.type === 'NOTE' && open) current = open[1] as GateId;
    if (m.type !== 'DECISION') continue;
    const named = /^(H\d) ·/.exec(m.text);
    const fromTech = m.tech ? /gate: (H\d)/.exec(m.tech) : null;
    const g = (named?.[1] ?? fromTech?.[1] ?? current) as GateId | null;
    if (g === gate && m.from !== 'fc') out.push({ personaId: m.from, at: m.at, text: m.text });
  }
  if (gate === 'H3' && out.length === 0 && r.builderId && stepIndex(r.stepId) > stepIndex('h3')) {
    const confirm = r.messages.find((m) => m.type === 'COMMAND' && m.text === '/confirm');
    out.push({ personaId: r.builderId, at: confirm?.at ?? 0, text: confirm ? 'Way B: /agent build + /confirm' : 'Building it (Way A)' });
  }
  const seen = new Set<string>();
  return out.filter((s) => (seen.has(s.personaId) ? false : (seen.add(s.personaId), true)));
}

/** Artifacts a person should look at before deciding each gate. */
export const GATE_EVIDENCE: Record<GateId, ArtifactKind[]> = {
  H0: ['candidates'],
  H1: ['tdrf_item', 'candidates'],
  H2: ['brd', 'mockup', 'spec', 'acceptance'],
  H3: ['branch', 'context_pack', 'spec'],
  H4: ['code_diff', 'scan_summary', 'agent_prompts'],
  H5: ['uat_guide', 'test_report'],
  H6: ['test_report', 'scan_summary', 'uat_guide'],
};

export function latestArtifact(r: Pick<RequestItem, 'artifacts'>, kind: ArtifactKind): Artifact | undefined {
  const list = r.artifacts.filter((a) => a.kind === kind);
  return list[list.length - 1];
}

export function evidenceFor(r: Pick<RequestItem, 'artifacts' | 'stepId'>): Artifact[] {
  const gate = stepById(r.stepId).gate;
  if (!gate) return [];
  return GATE_EVIDENCE[gate].map((k) => latestArtifact(r, k)).filter((a): a is Artifact => Boolean(a));
}

/** The latest message of a type from an actor (eg the Coding agent's readback). */
export function lastMessage(r: Pick<RequestItem, 'messages'>, type: string, from?: string) {
  for (let i = r.messages.length - 1; i >= 0; i -= 1) {
    const m = r.messages[i];
    if (m.type === type && (!from || m.from === from)) return m;
  }
  return undefined;
}

export const CHANNEL_WORDS: Record<RequestItem['channel'], string> = {
  email: 'email',
  gchat: 'Google Chat',
  request_app: 'the Request app',
  meeting_notes: 'meeting notes',
  mochi: 'Mochi',
  tdrf: 'TDRF',
  jira: 'JIRA',
  codecommit: 'a hand-pushed branch',
  alarm: 'a production alarm',
};
