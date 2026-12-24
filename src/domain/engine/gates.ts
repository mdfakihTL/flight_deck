import { EV } from '../missions';
import { STEPS, stepById } from '../pipeline';
import { can, ROLES } from '../roles';
import type { DomainEvent, GateApproval, GateId, Persona, RequestItem, Signature, StepId } from '../types';
import { enterStep, finishStep } from './steps';
import { addAudit, addFeed, addMessage, findRequest, result, type ActionResult, type SimState, updateRequest } from './state';

export interface GateCheck {
  ok: boolean;
  reason?: string;
  signature?: Signature;
  selfBlock?: boolean;
}

/** Picking (H0) and accepting (H5) belong to the person who asked, whatever their role. */
const isAskers = (gate: GateId | undefined, g: Signature): boolean => gate === 'H0' || (gate === 'H5' && g.key === 'business');
/** QA asked for it and signed as QA: then a product owner gives the business side's yes, so two people still look. */
const standsIn = (r: RequestItem, persona: Persona): boolean => persona.role === 'product_owner' && r.approvals.some((a) => a.signatureKey === 'qa' && a.personaId === r.requesterId);

/** May this person sign the gate the request is waiting at? */
export function checkGate(state: SimState, req: RequestItem, persona: Persona): GateCheck {
  const step = stepById(req.stepId);
  if (step.kind !== 'gate' || !step.signatures) return { ok: false, reason: 'This request is not waiting at a gate.' };
  if (req.stepState !== 'waiting') return { ok: false, reason: 'This gate is not open right now.' };
  const open = step.signatures.filter((g) => !req.approvals.some((a) => a.signatureKey === g.key));
  // Two names on a gate are two people: whoever signed here never gives the other signature too.
  if (req.approvals.some((a) => a.personaId === persona.id)) {
    return { ok: false, reason: `Your signature is in already. Waiting for ${open.map((g) => g.label).join(' + ')}.` };
  }
  const mine = open.find((g) => (isAskers(step.gate, g) ? persona.id === req.requesterId || standsIn(req, persona) : g.roles.includes(persona.role)));
  if (!mine) {
    if (open.length > 0 && (open.every((g) => isAskers(step.gate, g)) || open.some((g) => isAskers(step.gate, g) && g.roles.includes(persona.role)))) return { ok: false, reason: 'Only the person who asked for it can pick or accept it.' };
    const signed = step.signatures.find((g) => g.roles.includes(persona.role));
    if (signed && !open.includes(signed)) return { ok: false, reason: `The ${signed.label.toLowerCase()} signature is already in. Waiting for ${open.map((g) => g.label).join(' + ')}.` };
    return { ok: false, reason: `${ROLES[persona.role].label}s don’t sign ${step.gate}. It needs ${open.map((g) => g.label).join(' + ')}.` };
  }
  if (!isAskers(step.gate, mine) && !can(state.perms, persona.role, mine.permission)) {
    return { ok: false, reason: `Your role doesn’t hold “${mine.permission}” right now. The pipeline owner can change that.` };
  }
  if (step.gate === 'H4' && persona.id === req.builderId) {
    return {
      ok: false,
      selfBlock: true,
      reason: 'You built this. Nobody approves their own work: the review moves to the next reviewer.',
    };
  }
  if (step.gate === 'H5' && mine.key === 'qa' && persona.id === req.builderId) {
    return { ok: false, selfBlock: true, reason: 'Nobody certifies work they built.' };
  }
  return { ok: true, signature: mine };
}

const GO_OPTION: Partial<Record<StepId, string>> = {
  h1: 'Open it',
  h2: 'Approve',
  h4: 'Approve and merge',
  h5: 'Accept',
  h6: 'Release',
};

/** A person decides at a gate. The first option of each gate means "carry on". */
export function decideGate(
  state: SimState,
  requestId: string,
  persona: Persona,
  choice: string,
  note?: string,
  names: Record<string, string> = {},
): ActionResult {
  const req = findRequest(state, requestId);
  if (!req) return result(state);
  const step = stepById(req.stepId);
  const check = checkGate(state, req, persona);
  const events: DomainEvent[] = [];
  if (!check.ok || !check.signature) {
    let s = addAudit(state, { actor: persona.id, actorKind: 'person', role: persona.role, action: `Tried to sign ${step.gate}`, target: req.key, result: 'blocked', detail: check.reason });
    if (check.selfBlock) {
      events.push({ type: EV.gateBlockedSelf, personaId: persona.id, role: persona.role, requestId, data: { gate: step.gate ?? '' } });
      s = addFeed(s, 'warn', `${names[persona.id] ?? persona.name} tried to approve their own work on ${req.key}. Blocked by the wall.`, requestId, persona.id);
    }
    return result(s, events, { tone: 'warn', title: check.selfBlock ? 'Blocked: that’s your own work' : 'You can’t sign this one', body: check.reason });
  }
  const approval: GateApproval = { signatureKey: check.signature.key, personaId: persona.id, role: persona.role, at: state.now, choice, note };
  let s = updateRequest(state, requestId, (r) => ({
    ...r,
    approvals: [...r.approvals, approval],
    touchedBy: r.touchedBy.includes(persona.id) ? r.touchedBy : [...r.touchedBy, persona.id],
  }));
  s = addMessage(s, requestId, {
    type: 'DECISION',
    from: persona.id,
    to: 'fc',
    text: `${check.signature.label}: ${choice}${note ? ` — “${note}”` : ''}`,
    tech: `gate: ${step.gate}\nsignature: ${check.signature.key}\nby: ${persona.id} (${persona.role})`,
  });
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `${step.gate} · ${choice}`, target: req.key, result: 'ok', level: step.gate === 'H6' ? 3 : undefined });
  events.push({ type: EV.gateDecided, personaId: persona.id, role: persona.role, requestId, data: { gate: step.gate ?? '', choice } });

  const go = GO_OPTION[req.stepId];
  const isGo = choice === go;
  if (!isGo) {
    s = applyNonGo(s, requestId, choice);
    return result(s, events, { tone: 'info', title: `${step.gate}: ${choice}`, body: 'Flight Control moved the request and told everyone involved.' });
  }

  const latest = findRequest(s, requestId);
  const allSigned = step.signatures?.every((g) => latest?.approvals.some((a) => a.signatureKey === g.key));
  if (!allSigned) {
    const waiting = step.signatures?.filter((g) => !latest?.approvals.some((a) => a.signatureKey === g.key)).map((g) => g.label).join(' + ');
    return result(s, events, { tone: 'good', title: 'Signed', body: `Your signature is in. ${step.gate} still needs ${waiting}.` });
  }
  s = passGate(s, requestId);
  s = addFeed(s, 'person', `${names[persona.id] ?? persona.name} passed ${step.gate} on ${req.key}.`, requestId, persona.id);
  return result(s, events, { tone: 'good', title: `${step.gate} passed`, body: nextWords(req.stepId) });
}

function nextWords(stepId: StepId): string {
  const i = STEPS.findIndex((x) => x.id === stepId);
  const next = STEPS[i + 1];
  return next ? `Next: ${next.label.toLowerCase()}.` : 'Done.';
}

/** All signatures are in: run the gate's effect and move on. */
export function passGate(state: SimState, requestId: string): SimState {
  const req = findRequest(state, requestId);
  if (!req) return state;
  let s = state;
  if (req.stepId === 'h2' && req.jiraKeys.length === 0) {
    const prefix = projectPrefix(req.projects[0]);
    const n = 300 + (req.id.length * 7 + req.key.length * 13 + req.createdAt) % 200;
    const keys = req.projects.map((p, i) => `${projectPrefix(p) || prefix}-${n + i}`);
    s = updateRequest(s, requestId, (r) => ({ ...r, jiraKeys: keys }));
    s = addMessage(s, requestId, { type: 'NOTE', from: 'specs', to: 'fc', text: `Pushed to JIRA after approval: ${keys.join(', ')}, each linked to ${req.key} and naming the spec version.` });
  }
  if (req.stepId === 'h4') {
    s = addMessage(s, requestId, { type: 'NOTE', from: 'devops', to: 'fc', text: 'Merged to dev. CI/CD ran build → Gitleaks → Semgrep → Trivy. Summary posted in plain words; the developer approved the dev deploy at the scan gate.' });
  }
  if (req.stepId === 'h6') {
    s = addMessage(s, requestId, { type: 'NOTE', from: 'fc', to: 'devops', text: 'Release agreed by the developer and the manager (L3). The rollback image will be retagged first.' });
  }
  s = updateRequest(s, requestId, (r) => ({ ...r, stepState: 'done' }));
  return finishStep(s, requestId);
}

function projectPrefix(project?: string): string {
  const map: Record<string, string> = { lms_portal: 'LMS', fees_api: 'FEE', crm_portal: 'CRM', admissions_app: 'ADM', enrolment_ops: 'ENR' };
  return project ? map[project] ?? 'TECH' : 'TECH';
}

/** Ask for changes, close, merge, found a problem… */
function applyNonGo(state: SimState, requestId: string, choice: string): SimState {
  const req = findRequest(state, requestId);
  if (!req) return state;
  let s = state;
  switch (req.stepId) {
    case 'h0':
      s = updateRequest(s, requestId, (r) => ({ ...r, status: 'not_taken', stepState: 'done', outcome: 'Not submitted' }));
      return s;
    case 'h1':
      if (choice.startsWith('Merge')) {
        s = updateRequest(s, requestId, (r) => ({ ...r, status: 'closed', stepState: 'done', outcome: 'Merged with an existing request' }));
        return addMessage(s, requestId, { type: 'ACK', from: 'fc', to: req.requesterId, text: 'Merged with the existing request. The requester was told why, with the link.' });
      }
      s = updateRequest(s, requestId, (r) => ({ ...r, status: 'not_taken', stepState: 'done', outcome: 'Closed with a reason' }));
      return addMessage(s, requestId, { type: 'ACK', from: 'fc', to: req.requesterId, text: 'Closed with a reason. The requester was told in the channel they used.' });
    case 'h2':
      s = updateRequest(s, requestId, (r) => ({ ...r, reworkCount: r.reworkCount + 1 }));
      s = addMessage(s, requestId, { type: 'NOTE', from: 'fc', to: 'specs', text: 'Changes asked at H2: back to the Specs & Architect agent with the comments. The next version will be v2.' });
      return enterStep(s, requestId, 'spec');
    case 'h4':
    case 'h5':
      s = updateRequest(s, requestId, (r) => ({ ...r, reworkCount: r.reworkCount + 1 }));
      s = addMessage(s, requestId, { type: 'NOTE', from: 'fc', to: req.builderId ?? 'developer', text: req.stepId === 'h4' ? 'Changes requested in review: back to Build.' : 'A problem found in UAT becomes a JIRA bug linked to the story: back to Build on a fix/ branch.' });
      return enterStep(s, requestId, 'build');
    case 'h6':
      return addMessage(s, requestId, { type: 'NOTE', from: 'fc', to: 'people', text: 'Release held for now. It stays accepted and ready.' });
    default:
      return s;
  }
}

/** Colleagues sign background gates during office hours (focus requests wait for a real click). */
export function npcDecide(state: SimState, requestId: string, npcIds: Record<string, string>): SimState {
  const req = findRequest(state, requestId);
  if (!req || req.focus) return state;
  const step = stepById(req.stepId);
  if (step.kind !== 'gate' || !step.signatures) return state;
  let s = state;
  if (req.stepId === 'h0') {
    s = updateRequest(s, requestId, (r) => ({ ...r, candidates: r.candidates?.map((c) => ({ ...c, picked: c.tag === 'new' || c.tag === 'partly' })) }));
  }
  if (req.stepId === 'h3') {
    const dev = req.builderId ?? npcIds.developer;
    s = updateRequest(s, requestId, (r) => ({ ...r, builderId: dev, buildWay: hashWay(r.id), touchedBy: r.touchedBy.includes(dev) ? r.touchedBy : [...r.touchedBy, dev] }));
  }
  const latest = findRequest(s, requestId);
  if (!latest) return s;
  const approvals: GateApproval[] = step.signatures.map((g) => {
    const role = g.roles[0];
    let who = npcIds[role] ?? role;
    if (g.key === 'requester' || (step.gate === 'H5' && g.key === 'business')) who = latest.requesterId;
    if (step.gate === 'H4' && who === latest.builderId) who = npcIds.tech_lead;
    if (step.gate === 'H6' && g.key === 'dev') who = latest.builderId ?? who;
    return { signatureKey: g.key, personaId: who, role, at: s.now, choice: step.options?.[0] ?? 'OK' };
  });
  s = updateRequest(s, requestId, (r) => ({ ...r, approvals }));
  for (const a of approvals) {
    s = addMessage(s, requestId, { type: 'DECISION', from: a.personaId, to: 'fc', text: `${step.signatures.find((g) => g.key === a.signatureKey)?.label ?? 'Signed'}: ${a.choice}` });
  }
  s = addFeed(s, 'person', `${step.gate} passed on ${req.key} (${step.signatures.map((g) => g.label).join(' + ')}).`, requestId);
  return passGate(s, requestId);
}

function hashWay(id: string): 'A' | 'B' {
  return id.charCodeAt(id.length - 1) % 3 === 0 ? 'A' : 'B';
}
