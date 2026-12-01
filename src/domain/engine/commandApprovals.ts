import { approversFor, escalate, LEVEL_SLA_WORKING_HOURS, LEVELS } from '../levels';
import { EV } from '../missions';
import { can, ROLES } from '../roles';
import { addWorkingHours } from '../time';
import type { CommandRequest, DomainEvent, Level, Permission, Persona, Role } from '../types';
import { addAudit, addFeed, addMessage, result, type ActionResult, type SimState } from './state';
import { finishStep } from './steps';

export function isOpen(cr: CommandRequest): boolean {
  return cr.status === 'pending' || cr.status === 'escalated';
}

function levelPermission(level: Level, role: Role): Permission | null {
  if (level === 2) return 'level.L2';
  if (level === 3) return 'level.L3';
  if (level === 4) {
    if (role === 'head_of_tech') return 'level.L4.tech';
    if (role === 'cloud') return 'level.L4.cloud';
    if (role === 'security') return 'level.L4.privacy';
  }
  return null;
}

export interface KeyCheck {
  ok: boolean;
  reason?: string;
  groupIndex?: number;
  selfBlock?: boolean;
}

export function checkKey(state: SimState, cr: CommandRequest, persona: Persona): KeyCheck {
  if (!isOpen(cr)) return { ok: false, reason: 'Already decided.' };
  if (cr.authorId && cr.authorId === persona.id) {
    return { ok: false, selfBlock: true, reason: 'This is your own work. Someone who is not the author must approve it.' };
  }
  const signedGroups = new Set(
    cr.approvals.map((a) => cr.needs.findIndex((g) => g.includes(a.role))).filter((i) => i >= 0),
  );
  const groupIndex = cr.needs.findIndex((g, i) => !signedGroups.has(i) && g.includes(persona.role));
  if (groupIndex < 0) {
    const who = cr.needs.map((g) => g.map((r) => ROLES[r].label).join(' or ')).join(' + ');
    return { ok: false, reason: `L${cr.level} needs ${who}.` };
  }
  const perm = levelPermission(cr.level, persona.role);
  if (!perm || !can(state.perms, persona.role, perm)) {
    return { ok: false, reason: `Your role doesn’t hold the L${cr.level} key right now.` };
  }
  return { ok: true, groupIndex };
}

/** A person turns their key (approve) or refuses. L4 needs every key group. */
export function signCommand(state: SimState, crId: string, persona: Persona, approve: boolean, label: string): ActionResult {
  const cr = state.commandRequests.find((c) => c.id === crId);
  if (!cr) return result(state);
  const check = checkKey(state, cr, persona);
  const events: DomainEvent[] = [];
  if (!check.ok) {
    const s = addAudit(state, { actor: persona.id, actorKind: 'person', role: persona.role, action: `Tried L${cr.level} key: ${label}`, result: 'blocked', level: cr.level, detail: check.reason });
    if (check.selfBlock) events.push({ type: EV.gateBlockedSelf, personaId: persona.id, role: persona.role, data: { level: cr.level } });
    return result(s, events, { tone: 'warn', title: 'Not your key to turn', body: check.reason });
  }
  if (!approve) {
    let s: SimState = { ...state, commandRequests: state.commandRequests.map((c) => (c.id === crId ? { ...c, status: 'rejected' as const } : c)) };
    s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `Refused L${cr.level}: ${label}`, result: 'ok', level: cr.level });
    s = addFeed(s, 'person', `${persona.name} refused “${label}” (L${cr.level}).`, cr.requestId, persona.id);
    if (cr.requestId) s = addMessage(s, cr.requestId, { type: 'DECISION', from: persona.id, to: 'fc', text: `Refused: ${label}.` });
    events.push({ type: EV.commandRejected, personaId: persona.id, role: persona.role, data: { level: cr.level } });
    return result(s, events, { tone: 'info', title: 'Refused', body: 'The agent was told and will not run it.' });
  }
  const approvals = [...cr.approvals, { personaId: persona.id, role: persona.role, at: state.now }];
  const done = cr.needs.every((g) => approvals.some((a) => g.includes(a.role)));
  let s: SimState = {
    ...state,
    commandRequests: state.commandRequests.map((c) => (c.id === crId ? { ...c, approvals, status: done ? 'approved' : c.status } : c)),
  };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `Turned the L${cr.level} key: ${label}`, result: done ? 'ok' : 'pending', level: cr.level });
  events.push({ type: EV.commandKey, personaId: persona.id, role: persona.role, data: { level: cr.level, role: persona.role } });
  if (!done) {
    const left = cr.needs.filter((g) => !approvals.some((a) => g.includes(a.role))).map((g) => g.map((r) => ROLES[r].label).join(' or '));
    s = addFeed(s, 'person', `${persona.name} turned a key on “${label}”. Still needs: ${left.join(' + ')}.`, cr.requestId, persona.id);
    return result(s, events, { tone: 'good', title: 'Key turned', body: `Still needs ${left.join(' + ')}.` });
  }
  s = addFeed(s, 'good', `“${label}” approved at L${cr.level}. The agent goes ahead and logs it.`, cr.requestId, persona.id);
  if (cr.requestId) {
    s = addMessage(s, cr.requestId, { type: 'CONFIRM', from: 'fc', to: cr.askedBy, text: `Approved at L${cr.level} (${LEVELS[cr.level].name}). Go.` });
    s = applyCommandEffect(s, cr);
  }
  events.push({ type: EV.commandApproved, personaId: persona.id, role: persona.role, data: { level: cr.level } });
  return result(s, events, { tone: 'good', title: `Approved · L${cr.level}`, body: 'Logged in the black box with every key holder.' });
}

/** Some commands move their request on when approved (eg promote to UAT finishes the test step). */
function applyCommandEffect(state: SimState, cr: CommandRequest): SimState {
  if (!cr.requestId) return state;
  const req = state.requests.find((r) => r.id === cr.requestId);
  if (!req) return state;
  if (cr.commandId === 'promote_uat' && req.stepId === 'test' && req.stepState === 'hold') {
    const s: SimState = { ...state, requests: state.requests.map((r) => (r.id === req.id ? { ...r, stepState: 'working', holdReason: undefined, workLeft: 0 } : r)) };
    return finishStep(s, req.id);
  }
  return state;
}

/** Nobody answered in time: the request moves up one level, never down. */
export function escalateOverdue(state: SimState): SimState {
  let s = state;
  for (const cr of state.commandRequests) {
    if (!isOpen(cr) || state.now <= cr.dueBy || cr.level >= 4) continue;
    const level = escalate(cr.level);
    const due = addWorkingHours(state.now, LEVEL_SLA_WORKING_HOURS[level] || 18);
    s = {
      ...s,
      commandRequests: s.commandRequests.map((c) =>
        c.id === cr.id ? { ...c, level, needs: approversFor(level, c.factors), approvals: [], status: 'escalated' as const, dueBy: due } : c,
      ),
    };
    s = addFeed(s, 'warn', `Nobody answered “${cr.detail}” in time. It moved up to L${level}.`, cr.requestId);
    s = addAudit(s, { actor: 'fc', actorKind: 'system', action: `Escalated to L${level}`, target: cr.detail, result: 'pending', level });
  }
  return s;
}
