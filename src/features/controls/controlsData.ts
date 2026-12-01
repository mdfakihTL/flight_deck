import { primaryAgentId } from '../../domain/engine/steps';
import { stepById } from '../../domain/pipeline';
import type { Agent, AgentStatus, RequestItem } from '../../domain/types';

/** Pure helpers for the Controls screen. */

export function isOpen(r: RequestItem): boolean {
  return r.status !== 'closed' && r.status !== 'not_taken';
}

/** Open requests each agent is working on right now (agent steps that are 'working'). */
export function jobsByAgent(requests: RequestItem[]): Map<string, RequestItem[]> {
  const map = new Map<string, RequestItem[]>();
  for (const r of requests) {
    if (!isOpen(r) || r.stepState !== 'working' || !primaryAgentId(r)) continue;
    for (const id of stepById(r.stepId).agentIds ?? []) {
      map.set(id, [...(map.get(id) ?? []), r]);
    }
  }
  return map;
}

/** Agents that can be paused or resumed from the board (on the floor and not a draft). */
export function boardAgents(agents: Agent[]): Agent[] {
  const onBoard: AgentStatus[] = ['live', 'paused', 'resting'];
  return agents.filter((a) => onBoard.includes(a.status));
}

export interface HeldItem {
  request: RequestItem;
  why: string;
  kind: 'switch' | 'hold';
}

/** Items where agents are switched off (/pipeline off) or the work is on hold, newest first. */
export function heldItems(requests: RequestItem[]): HeldItem[] {
  const out: HeldItem[] = [];
  for (const r of requests) {
    if (!isOpen(r)) continue;
    if (!r.pipelineOn) out.push({ request: r, kind: 'switch', why: 'Agents switched off for this item (/pipeline off). People carry on by hand.' });
    else if (r.stepState === 'hold') out.push({ request: r, kind: 'hold', why: r.holdReason ?? 'On hold.' });
  }
  return out.sort((a, b) => b.request.stepStartedAt - a.request.stepStartedAt);
}

/** The breach drill (DPDP control E9): agents contain, people notify, nothing is deleted. */
export interface DrillStep {
  id: string;
  who: 'rules' | 'agent' | 'person';
  title: string;
  body: string;
  control?: string;
}

export const DRILL_STEPS: DrillStep[] = [
  { id: 'detect', who: 'rules', control: 'E3', title: 'Spotted', body: 'The personal-data scan finds a student’s phone number pasted into a JIRA comment on LMS-305. Personal data in the wrong place counts as a breach, even by accident.' },
  { id: 'pause', who: 'agent', control: 'E9', title: 'Item paused', body: 'Flight Control flips the item’s switch (/pipeline off). No agent reads or copies LMS-305 any more.' },
  { id: 'token', who: 'agent', title: 'Own access revoked', body: 'The Testing agent revokes its own JIRA token for this project, so the data can’t travel further through it.' },
  { id: 'quarantine', who: 'agent', title: 'Copy quarantined', body: 'The case-file copy of the comment is masked and quarantined. The original stays untouched for the investigators.' },
  { id: 'alert', who: 'rules', control: 'E9', title: 'People alerted', body: 'The breach owner and the DPO contact get a Google Chat card: what, where, when, and what was contained.' },
  { id: 'evidence', who: 'rules', control: 'E8', title: 'Evidence kept', body: 'Every step is written to the black box. Agents never delete logs or evidence.' },
  { id: 'decide', who: 'person', title: 'People decide', body: 'The DPO and Legal decide whether it must be reported, and to whom. Agents contain; people notify.' },
];
