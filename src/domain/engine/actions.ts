import { EV } from '../missions';
import { stepById } from '../pipeline';
import { can } from '../roles';
import { DAY } from '../time';
import type { Candidate, Channel, DomainEvent, Persona, Priority, RequestItem } from '../types';
import { answerQuestion as kbAnswer, classify, makeCandidates, piiLabel, redactPII, titleFrom } from './capture';
import { passGate } from './gates';
import { addAudit, addFeed, addMessage, findRequest, result, type ActionResult, type SimState, updateRequest } from './state';
import { charge, enterStep, finishStep, nextKeyNumber, resumeFromHold } from './steps';

function blank(id: string, key: string, now: number, base: Partial<RequestItem>): RequestItem {
  return {
    id,
    key,
    title: '',
    summary: '',
    kind: 'change',
    dept: 'tech',
    requesterId: '',
    channel: 'gchat',
    projects: [],
    priority: 'normal',
    createdAt: now,
    dueAt: now + 21 * DAY,
    stepId: 'intake',
    stepState: 'working',
    stepStartedAt: now,
    workLeft: 0,
    workPlanned: 0,
    stepCost: 0,
    status: 'captured',
    approvals: [],
    jiraKeys: [],
    pipelineOn: true,
    touchedBy: [],
    cost: 0,
    tokens: 0,
    nightMinutes: 0,
    reworkCount: 0,
    messages: [],
    artifacts: [],
    focus: true,
    piiRedacted: 0,
    ...base,
  };
}

function keyFor(state: SimState, n: number): string {
  return state.era === 'unified' ? `FD-${n}` : `TDRF-${n}`;
}

export interface CaptureInput {
  text: string;
  channel: Channel;
  priority: Priority;
  projects: string[];
}

/**
 * A requester writes in plain words. The PII Shield removes personal data first (E1),
 * then Intake sorts it: change → candidates for H0, bug → straight to JIRA, question → answered.
 */
export function captureMessage(state: SimState, persona: Persona, input: CaptureInput): ActionResult {
  if (!can(state.perms, persona.role, 'request.create')) {
    return result(state, [], { tone: 'warn', title: 'Your role can’t raise requests here' });
  }
  const events: DomainEvent[] = [];
  const { text, hits } = redactPII(input.text.trim());
  const n = nextKeyNumber(state);
  const id = `r-${n}`;
  let s = state;
  if (hits.length) {
    for (const h of hits) {
      s = addAudit(s, { actor: 'pii-shield', actorKind: 'system', action: `Removed a ${piiLabel(h.kind)} at intake`, target: keyFor(s, n), result: 'ok', control: 'E1', detail: 'Removed before anything was stored, sent to a model or indexed.' });
    }
    s = addFeed(s, 'good', `PII Shield removed ${hits.length} personal detail${hits.length > 1 ? 's' : ''} before anything was stored (control E1).`, id, 'pii-shield');
    events.push({ type: EV.captureRedacted, personaId: persona.id, role: persona.role, data: { count: hits.length } });
  }
  const kind = classify(text);
  const firstLine = text.split(/\n/)[0] ?? text;
  const req = blank(id, keyFor(s, n), s.now, {
    title: titleFrom(firstLine),
    summary: text,
    kind,
    dept: persona.dept,
    requesterId: persona.id,
    channel: input.channel,
    projects: input.projects,
    priority: input.priority,
    piiRedacted: hits.length,
    touchedBy: [persona.id],
  });
  s = { ...s, requests: [req, ...s.requests] };
  s = addMessage(s, id, { type: 'NOTE', from: persona.id, to: 'intake', text: `“${text}”`, tech: hits.length ? `pii_shield: ${hits.map((h) => h.kind).join(', ')} removed (E1)` : 'pii_shield: nothing found' });
  s = addMessage(s, id, { type: 'HANDOFF', from: 'fc', to: 'intake', text: 'Hand-off: sort this message and check each need against what exists.' });
  s = addMessage(s, id, { type: 'READBACK', from: 'intake', to: 'fc', text: 'Read back: one message, sort into change, bug or question; check the catalogue, open requests and JIRA bugs; never file what the requester hasn’t confirmed.' });
  s = addMessage(s, id, { type: 'CONFIRM', from: 'fc', to: 'intake', text: 'Go.' });
  events.push({ type: EV.captureSubmitted, personaId: persona.id, role: persona.role, requestId: id, data: { channel: input.channel, kind } });

  if (kind === 'question') {
    const answer = kbAnswer(text);
    s = addMessage(s, id, { type: 'DONE', from: 'intake', to: persona.id, text: `Answered from the knowledge base: ${answer}` });
    s = updateRequest(s, id, (r) => ({ ...r, status: 'closed', stepState: 'done', outcome: 'Answered from the knowledge base' }));
    s = addFeed(s, 'agent', `Intake answered a question from ${persona.name} straight away.`, id, 'intake');
    return result(s, events, { tone: 'good', title: 'Answered straight away', body: answer });
  }

  if (kind === 'bug') {
    const prefix = projectPrefix(input.projects[0]);
    const bugKey = `${prefix}-${380 + (n % 60)}`;
    s = updateRequest(s, id, (r) => ({ ...r, jiraKeys: [bugKey], status: 'in_jira' }));
    s = addMessage(s, id, { type: 'DONE', from: 'intake', to: 'fc', text: `This is a bug, not a change: filed straight in JIRA as ${bugKey}.` });
    s = addMessage(s, id, { type: 'DONE', from: 'testing', to: 'fc', text: 'Reproduced the bug in dev with steps, expected vs actual, and a screenshot. It is real.' });
    s = addMessage(s, id, { type: 'DONE', from: 'devops', to: 'fc', text: `Created fix/${bugKey.toLowerCase()} from dev with the bug report inside.` });
    s = updateRequest(s, id, (r) => ({ ...r, branch: `fix/${bugKey.toLowerCase()}` }));
    s = enterStep(s, id, 'h3');
    s = addFeed(s, 'agent', `Bug from ${persona.name} reproduced and filed as ${bugKey}. A developer picks how to fix it.`, id, 'testing');
    return result(s, events, { tone: 'good', title: `Filed as bug ${bugKey}`, body: 'Reproduced first, then a fix/ branch was made. No TDRF item needed for bugs.' });
  }

  const candidates = makeCandidates(text, (i) => `${id}-c${i + 1}`);
  s = updateRequest(s, id, (r) => ({ ...r, candidates, title: titleFrom(candidates[0]?.text ?? r.title) }));
  s = addMessage(s, id, {
    type: 'DONE',
    from: 'intake',
    to: persona.id,
    text: `We found ${candidates.length} thing${candidates.length > 1 ? 's' : ''} in your message. Tick the ones to take up.`,
    tech: candidates.map((c) => `- ${c.tag}: ${c.text}`).join('\n'),
  });
  s = enterStep(s, id, 'h0');
  s = addFeed(s, 'agent', `Intake split ${persona.name}’s message into ${candidates.length} need${candidates.length > 1 ? 's' : ''}. Waiting for them to pick (H0).`, id, 'intake');
  return result(s, events, { tone: 'good', title: `Intake found ${candidates.length} thing${candidates.length > 1 ? 's' : ''}`, body: 'Pick the ones to take up (H0).' });
}

function projectPrefix(project?: string): string {
  const map: Record<string, string> = { lms_portal: 'LMS', fees_api: 'FEE', crm_portal: 'CRM', admissions_app: 'ADM', enrolment_ops: 'ENR' };
  return project ? map[project] ?? 'TECH' : 'LMS';
}

/** H0: the requester ticks needs. Each picked one gets its own case file, also one that exists but is not enough. Nothing picked closes it. */
export function pickItems(state: SimState, requestId: string, persona: Persona, pickedIds: string[]): ActionResult {
  const req = findRequest(state, requestId);
  if (!req || req.stepId !== 'h0' || !req.candidates) return result(state);
  if (persona.id !== req.requesterId) {
    return result(state, [], { tone: 'warn', title: 'Only the requester picks', body: 'H0 belongs to the person who asked.' });
  }
  const chosen: Candidate[] = req.candidates.filter((c) => pickedIds.includes(c.id));
  const toFile = chosen.filter((c) => c.tag !== 'requested');
  const joined = chosen.filter((c) => c.tag === 'requested');
  const answered = req.candidates.filter((c) => c.tag === 'exists' && !pickedIds.includes(c.id));
  let s = updateRequest(state, requestId, (r) => ({ ...r, candidates: r.candidates?.map((c) => ({ ...c, picked: pickedIds.includes(c.id) })) }));
  const events: DomainEvent[] = [{ type: EV.h0Picked, personaId: persona.id, role: persona.role, requestId, data: { count: chosen.length } }];

  for (const c of answered) {
    s = addMessage(s, requestId, { type: 'NOTE', from: 'intake', to: persona.id, text: `Already exists: ${c.evidence}` });
  }
  for (const c of joined) {
    s = addMessage(s, requestId, { type: 'NOTE', from: 'intake', to: persona.id, text: `Joined the existing request: ${c.evidence}` });
  }
  if (toFile.length === 0) {
    s = updateRequest(s, requestId, (r) => ({ ...r, status: 'closed', stepState: 'done', outcome: joined.length ? 'Joined existing requests' : 'Nothing new to file' }));
    return result(s, events, { tone: 'info', title: 'Nothing new to file', body: 'You were linked to what already exists.' });
  }

  const [first, ...rest] = toFile;
  s = updateRequest(s, requestId, (r) => ({ ...r, title: titleFrom(first.text) }));
  s = addMessage(s, requestId, { type: 'DECISION', from: persona.id, to: 'fc', text: `Picked: ${toFile.map((c) => `“${titleFrom(c.text)}”`).join(', ')}.` });
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: 'H0 · picked items', target: req.key, result: 'ok' });
  s = updateRequest(s, requestId, (r) => ({ ...r, approvals: [{ signatureKey: 'requester', personaId: persona.id, role: persona.role, at: s.now, choice: 'Submit picked items' }] }));
  s = passGate(s, requestId);

  for (const c of rest) {
    const n = nextKeyNumber(s);
    const id = `r-${n}`;
    const child = blank(id, keyFor(s, n), s.now, {
      title: titleFrom(c.text),
      summary: c.text,
      dept: req.dept,
      requesterId: req.requesterId,
      channel: req.channel,
      projects: req.projects,
      priority: req.priority,
      touchedBy: [persona.id],
      stepId: 'h0',
      candidates: [{ ...c, picked: true }],
      status: 'submitted',
    });
    s = { ...s, requests: [child, ...s.requests] };
    s = addMessage(s, id, { type: 'NOTE', from: 'fc', to: 'requirements', text: `Split from ${req.key}: its own case file from this moment.` });
    s = enterStep(s, id, 'research');
  }
  s = addFeed(s, 'person', `${persona.name} picked ${toFile.length} item${toFile.length > 1 ? 's' : ''}. Each has its own case file; the Requirements agent starts tonight if needed.`, requestId, persona.id);
  return result(s, events, { tone: 'good', title: `${toFile.length} item${toFile.length > 1 ? 's' : ''} submitted`, body: 'Each one has its own case file now. The Requirements agent is researching.' });
}

/** A person answers an agent's UNABLE question; the agent carries on. */
export function answerAgentQuestion(state: SimState, requestId: string, persona: Persona, answer: string): ActionResult {
  const req = findRequest(state, requestId);
  if (!req || req.stepState !== 'question' || !req.question) return result(state);
  if (req.question.toRole !== persona.role) {
    return result(state, [], { tone: 'warn', title: 'This question is for someone else', body: `It was sent to the ${req.question.toRole.replace('_', ' ')}.` });
  }
  let s = addMessage(state, requestId, { type: 'DECISION', from: persona.id, to: req.question.fromAgentId, text: `Answer: ${answer}` });
  s = addMessage(s, requestId, { type: 'CONFIRM', from: 'fc', to: req.question.fromAgentId, text: 'Answer received. Readback updated and confirmed. Go.' });
  s = updateRequest(s, requestId, (r) => ({ ...r, stepState: 'working', question: undefined, touchedBy: r.touchedBy.includes(persona.id) ? r.touchedBy : [...r.touchedBy, persona.id] }));
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: 'Answered an agent question', target: req.key, result: 'ok', detail: answer });
  s = addFeed(s, 'person', `${persona.name} answered the ${req.question.fromAgentId} agent on ${req.key}. Work carries on.`, requestId, persona.id);
  return result(s, [{ type: EV.questionAnswered, personaId: persona.id, role: persona.role, requestId }], { tone: 'good', title: 'Answered', body: 'The agent read back the answer and carried on.' });
}

/** /agent build: the Coding agent reads back what it will change and waits for /confirm. */
export function agentBuild(state: SimState, requestId: string, persona: Persona): ActionResult {
  const req = findRequest(state, requestId);
  if (!req || req.stepId !== 'h3') return result(state, [], { tone: 'warn', title: '/agent build works on a story waiting at H3' });
  if (!can(state.perms, persona.role, 'cmd.build')) return result(state, [], { tone: 'warn', title: 'Your role can’t command the Coding agent', body: 'Only the assigned developer or the tech lead can.' });
  const coding = state.agents.find((a) => a.id === 'coding');
  if (coding?.status === 'paused') return result(state, [], { tone: 'warn', title: 'The Coding agent is paused', body: 'Resume it in Crew, or build it yourself (Way A).' });
  let s = updateRequest(state, requestId, (r) => ({
    ...r,
    builderId: persona.id,
    awaitingConfirm: true,
    touchedBy: r.touchedBy.includes(persona.id) ? r.touchedBy : [...r.touchedBy, persona.id],
  }));
  s = addMessage(s, requestId, { type: 'COMMAND', from: persona.id, to: 'coding', text: '/agent build' });
  s = addMessage(s, requestId, {
    type: 'READBACK',
    from: 'coding',
    to: persona.id,
    text: `I will change only the files in context.md on ${req.branch ?? 'the story branch'}, add unit tests, and push. I won’t touch other branches, the spec, or any table or column. Type /confirm to start.`,
    tech: `type: READBACK\ncase: ${req.key}\nwill_do: [edit files from context.md, unit tests, push to ${req.branch ?? 'branch'}]\nwill_not_do: [other branches, spec changes, schema changes, hidden tests]\ninputs_read: spec pack ${req.artifacts.find((a) => a.kind === 'spec')?.version ?? 'v1'}, graph @ dev\nquestions: []`,
  });
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: '/agent build', target: req.key, result: 'pending', level: 0 });
  return result(s, [{ type: EV.buildReadback, personaId: persona.id, role: persona.role, requestId }], { tone: 'info', title: 'The Coding agent read back its plan', body: 'Nothing starts until you type /confirm.' });
}

export function confirmBuild(state: SimState, requestId: string, persona: Persona): ActionResult {
  const req = findRequest(state, requestId);
  if (!req || !req.awaitingConfirm) return result(state, [], { tone: 'warn', title: 'Nothing to confirm', body: 'Type /agent build first.' });
  if (req.builderId !== persona.id) return result(state, [], { tone: 'warn', title: 'Only the person who typed /agent build can confirm' });
  let s = updateRequest(state, requestId, (r) => ({
    ...r,
    awaitingConfirm: false,
    buildWay: 'B',
    approvals: [{ signatureKey: 'dev', personaId: persona.id, role: persona.role, at: state.now, choice: 'Way B: /agent build' }],
  }));
  s = addMessage(s, requestId, { type: 'COMMAND', from: persona.id, to: 'coding', text: '/confirm' });
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: '/confirm (Coding agent starts)', target: req.key, result: 'ok', level: 0 });
  s = passGate(s, requestId);
  s = addFeed(s, 'agent', `Coding agent started on ${req.key} after ${persona.name}’s /confirm. Short-lived workspace, story branch only.`, requestId, 'coding');
  return result(s, [{ type: EV.buildConfirmed, personaId: persona.id, role: persona.role, requestId }], { tone: 'good', title: 'Coding agent started', body: 'In a short-lived workspace with only the story branch. Watch the case file.' });
}

/** Way A: the developer builds with their own AI assistant (the spec pack is in the branch). */
export function buildMyself(state: SimState, requestId: string, persona: Persona): ActionResult {
  const req = findRequest(state, requestId);
  if (!req || req.stepId !== 'h3') return result(state);
  if (!can(state.perms, persona.role, 'gate.H3')) return result(state, [], { tone: 'warn', title: 'Only a developer chooses how to build' });
  let s = updateRequest(state, requestId, (r) => ({
    ...r,
    builderId: persona.id,
    buildWay: 'A',
    awaitingConfirm: false,
    touchedBy: r.touchedBy.includes(persona.id) ? r.touchedBy : [...r.touchedBy, persona.id],
    approvals: [{ signatureKey: 'dev', personaId: persona.id, role: persona.role, at: state.now, choice: 'Way A: I’ll build it' }],
  }));
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: 'H3 · Way A (own AI assistant)', target: req.key, result: 'ok' });
  s = passGate(s, requestId);
  return result(s, [{ type: EV.gateDecided, personaId: persona.id, role: persona.role, requestId, data: { gate: 'H3', choice: 'A' } }], { tone: 'good', title: 'Over to you', body: 'The spec pack and context.md are already in the branch for your own AI assistant.' });
}

/** /agent test: QA or a developer asks the Testing agent for a run, any time after dev. */
export function agentTest(state: SimState, requestId: string, persona: Persona, scope: 'smoke' | 'load' | 'all'): ActionResult {
  const req = findRequest(state, requestId);
  if (!req) return result(state);
  if (!can(state.perms, persona.role, 'cmd.test')) return result(state, [], { tone: 'warn', title: 'Your role can’t command the Testing agent' });
  const okSteps = ['test', 'h5', 'h6', 'release', 'h4'];
  if (!okSteps.includes(req.stepId)) return result(state, [], { tone: 'warn', title: 'Nothing deployed to test yet', body: '/agent test works once the change is in dev or UAT.' });
  const cost = scope === 'load' ? 42 : scope === 'all' ? 30 : 8;
  let s = addMessage(state, requestId, { type: 'COMMAND', from: persona.id, to: 'testing', text: `/agent test ${scope}` });
  s = addMessage(s, requestId, { type: 'READBACK', from: 'testing', to: persona.id, text: scope === 'load' ? 'Plan: k6 at 2× normal traffic in UAT, off-hours rules waived for this run; pass if p95 within 20% of baseline and errors under 1%.' : `Plan: ${scope === 'all' ? 'smoke, functional, hidden acceptance and regression' : 'smoke and /health'} on the current build.` });
  s = addMessage(s, requestId, { type: 'DONE', from: 'testing', to: persona.id, text: scope === 'load' ? 'Load: p95 412 ms (+6% vs baseline), errors 0.2%. Pass ✓' : scope === 'all' ? 'All green: smoke ✓, functional 18/18 ✓, hidden acceptance 6/6 ✓, regression 211/211 ✓.' : 'Smoke ✓ and /health ✓ on the current build.' });
  const prior = findRequest(s, requestId)?.artifacts.filter((a) => a.kind === 'test_report').length ?? 0;
  s = updateRequest(s, requestId, (r) => ({
    ...r,
    cost: r.cost + cost,
    artifacts: [...r.artifacts, { id: `${r.id}-tr${prior + 1}`, kind: 'test_report', title: `Test evidence (/agent test ${scope})`, version: `v${prior + 1}`, by: 'testing', at: s.now, lane: 'test', preview: 'Evidence attached for every check.', body: 'Screenshots, logs and timings attached to the case file.' }],
  }));
  s = { ...s, budgets: s.budgets.map((b) => (b.dept === req.dept ? { ...b, spentMTD: b.spentMTD + cost } : b)) };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `/agent test ${scope}`, target: req.key, result: 'ok', level: scope === 'load' ? 2 : 0 });
  return result(s, [{ type: EV.testRun, personaId: persona.id, role: persona.role, requestId, data: { scope } }], { tone: 'good', title: 'Tests ran', body: 'Evidence is in the case file.' });
}

export function holdRequest(state: SimState, requestId: string, persona: Persona): ActionResult {
  const req = findRequest(state, requestId);
  if (!req) return result(state);
  if (!can(state.perms, persona.role, 'request.hold')) return result(state, [], { tone: 'warn', title: 'Your role can’t hold requests' });
  let s = updateRequest(state, requestId, (r) => ({ ...r, stepState: 'hold', holdReason: `Held by ${persona.name}` }));
  s = addMessage(s, requestId, { type: 'HOLD', from: persona.id, to: 'fc', text: '/hold: paused until someone resumes it.' });
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: '/hold', target: req.key, result: 'ok' });
  return result(s, [], { tone: 'info', title: 'On hold', body: 'Flight Control will resume it from where it stopped.' });
}

export function resumeRequest(state: SimState, requestId: string, persona: Persona): ActionResult {
  const req = findRequest(state, requestId);
  if (!req) return result(state);
  if (!can(state.perms, persona.role, 'request.hold')) return result(state, [], { tone: 'warn', title: 'Your role can’t resume requests' });
  let s = resumeFromHold(state, requestId, `/resume by ${persona.name}: carried on from where it stopped.`);
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: '/resume', target: req.key, result: 'ok' });
  return result(s, [], { tone: 'good', title: 'Resumed' });
}

/** The per-item switch (/pipeline off): agents stop helping on this item; people carry on by hand. */
export function setPipeline(state: SimState, requestId: string, persona: Persona, on: boolean): ActionResult {
  const req = findRequest(state, requestId);
  if (!req) return result(state);
  if (!can(state.perms, persona.role, 'request.pipelineSwitch')) return result(state, [], { tone: 'warn', title: 'Your role can’t switch agents off for an item' });
  let s = updateRequest(state, requestId, (r) => ({ ...r, pipelineOn: on }));
  s = addMessage(s, requestId, { type: on ? 'RESUME' : 'HOLD', from: persona.id, to: 'fc', text: on ? '/pipeline on: agents help again from this step.' : '/pipeline off: agents stop helping on this item. People carry on by hand.' });
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: on ? '/pipeline on' : '/pipeline off', target: req.key, result: 'ok' });
  const events: DomainEvent[] = on ? [] : [{ type: EV.pipelineOff, personaId: persona.id, role: persona.role, requestId }];
  return result(s, events, { tone: 'info', title: on ? 'Agents back on' : 'Agents off for this item' });
}

/** Finish an agent step at once (presenter shortcut: "skip ahead"). */
export function nudge(state: SimState, requestId: string): ActionResult {
  const req = findRequest(state, requestId);
  if (!req) return result(state);
  const step = stepById(req.stepId);
  if (step.kind !== 'agent' || req.stepState !== 'working') return result(state);
  const remaining = req.workPlanned > 0 ? (req.stepCost * Math.max(0, req.workLeft)) / req.workPlanned : 0;
  const charged = charge(state, requestId, remaining);
  const s = updateRequest(charged, requestId, (r) => ({ ...r, workLeft: 0 }));
  return result(finishStep(s, requestId), [], { tone: 'info', title: 'Skipped ahead', body: `${step.label} finished.` });
}
