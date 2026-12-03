import { stepById } from '../pipeline';
import { nextRandom, pick } from '../rng';
import { HOUR, MINUTE, isNight, isOfficeHours, istDayStart, istParts, isWeekend } from '../time';
import type { Channel, DeptId, Priority, RequestItem } from '../types';
import { fireScheduledAutomations } from './automations';
import { escalateOverdue } from './commandApprovals';
import { npcDecide } from './gates';
import { addFeed, addMessage, type SimState, updateRequest } from './state';
import { charge, enterStep, finishStep, holdFor, nextKeyNumber, primaryAgentId, resumeFromHold, workBlocker } from './steps';

const MAX_STEP = 5; // minutes per sub-step

/** Advance the demo by `minutes`, in small sub-steps so nothing is skipped. */
export function tick(state: SimState, minutes: number, npcIds: Record<string, string>): SimState {
  let s = state;
  let left = Math.max(0, minutes);
  while (left > 0) {
    const dt = Math.min(MAX_STEP, left);
    s = subStep(s, dt, npcIds);
    left -= dt;
  }
  return s;
}

function subStep(state: SimState, dt: number, npcIds: Record<string, string>): SimState {
  const before = state.now;
  const now = before + dt * MINUTE;
  let s: SimState = { ...state, now };
  s = clockEvents(s, before, now);
  s = fireScheduledAutomations(s, before, now);

  for (const req of s.requests) {
    if (req.stepState === 'done' || req.status === 'closed' || req.status === 'not_taken') continue;
    s = advanceRequest(s, req.id, dt, npcIds);
  }
  s = escalateOverdue(s);
  s = maybeArrive(s, before, now);
  return s;
}

function advanceRequest(state: SimState, id: string, dt: number, npcIds: Record<string, string>): SimState {
  const req = state.requests.find((r) => r.id === id);
  if (!req) return state;
  const step = stepById(req.stepId);
  let s = state;

  if (req.stepState === 'hold') {
    if (req.holdReason && /budget|ceiling|cap of/i.test(req.holdReason)) {
      const blocker = workBlocker(s, { ...req, stepState: 'working' });
      if (!blocker && step.kind === 'agent') s = resumeFromHold(s, id, 'Budget or ceiling cleared: resumed from where it stopped.');
    }
    return s;
  }

  if (step.kind === 'gate') {
    if (req.stepState !== 'waiting' || req.focus || !isOfficeHours(s.now)) return s;
    const leftMin = req.workLeft - dt;
    if (leftMin > 0) return updateRequest(s, id, (r) => ({ ...r, workLeft: leftMin }));
    return npcDecide(s, id, npcIds);
  }

  if (step.kind !== 'agent' || req.stepState !== 'working') return s;
  const blocker = workBlocker(s, req);
  if (blocker) {
    const human = !primaryAgentId(req);
    if (human || blocker.includes('paused')) return s; // waits quietly
    return holdFor(s, id, blocker);
  }
  const progress = Math.min(dt, req.workLeft);
  const costNow = req.workPlanned > 0 ? (req.stepCost * progress) / req.workPlanned : 0;
  s = charge(s, id, costNow);
  const night = isNight(s.now);
  const elapsedBefore = req.workPlanned - req.workLeft;
  const elapsedAfter = elapsedBefore + progress;
  s = updateRequest(s, id, (r) => ({ ...r, workLeft: r.workLeft - progress, nightMinutes: r.nightMinutes + (night ? progress : 0) }));
  const agentId = primaryAgentId(req);
  if (agentId && Math.floor(elapsedAfter / 30) > Math.floor(elapsedBefore / 30) && elapsedAfter < req.workPlanned) {
    const pctDone = Math.round((elapsedAfter / Math.max(1, req.workPlanned)) * 100);
    s = addMessage(s, id, { type: 'WORKING', from: agentId, to: 'fc', text: `Heartbeat: ${pctDone}% done.` });
  }
  const after = s.requests.find((r) => r.id === id);
  if (after && after.workLeft <= 0) s = finishStep(s, id);
  return s;
}

function clockEvents(state: SimState, before: number, now: number): SimState {
  let s = state;
  const dayBefore = istDayStart(before);
  const dayNow = istDayStart(now);
  if (dayNow !== dayBefore) {
    s = {
      ...s,
      agents: s.agents.map((a) => ({ ...a, status: a.status === 'resting' ? 'live' : a.status, stats: { ...a.stats, costToday: 0 } })),
    };
    s = addFeed(s, 'system', 'Midnight: every agent’s daily ceiling reset.');
    if (istParts(now).day === 1) {
      s = { ...s, budgets: s.budgets.map((b) => ({ ...b, spentMTD: 0, daily: [] })), org: { ...s.org, platformSpentMTD: 0 } };
      s = addFeed(s, 'good', 'New month: every department’s AI budget is full again.');
    }
  }
  const evening = dayBefore + 18 * HOUR;
  if (before < evening && now >= evening) {
    s = { ...s, nightCounter: { since: evening, agentSteps: 0, messages: 0, cost: 0 } };
    s = addFeed(s, 'agent', '6 PM: people log off. Agents keep the work moving.');
  }
  const morning = dayNow + 9 * HOUR;
  if (before < morning && now >= morning && s.nightCounter.since > 0) {
    const gatesWaiting = s.requests.filter((r) => stepById(r.stepId).kind === 'gate' && r.stepState === 'waiting').length;
    const questions = s.requests.filter((r) => r.stepState === 'question').length;
    const highlights = s.feed.filter((f) => f.at >= s.nightCounter.since && (f.tone === 'agent' || f.tone === 'good' || f.tone === 'warn')).slice(0, 4).map((f) => f.text);
    s = {
      ...s,
      nightReport: {
        from: s.nightCounter.since,
        to: now,
        agentSteps: s.nightCounter.agentSteps,
        messages: s.nightCounter.messages,
        cost: s.nightCounter.cost,
        questions,
        gatesWaiting,
        highlights,
      },
      nightCounter: { since: 0, agentSteps: 0, messages: 0, cost: 0 },
    };
    if (!isWeekend(now)) s = addFeed(s, 'person', `9 AM: ${gatesWaiting} decisions in the morning list, sorted by due date.`);
  }
  return s;
}

interface Template {
  title: string;
  summary: string;
  dept: DeptId;
  requester: string;
  projects: string[];
}

const ARRIVALS: Template[] = [
  { title: 'Show batch code on the attendance report', summary: 'Centre managers can’t tell batches apart in the report.', dept: 'ops', requester: 'asha-npc', projects: ['lms_portal'] },
  { title: 'Counsellor can tag a lead as “call later”', summary: 'Counsellors lose leads that asked to be called back.', dept: 'admissions', requester: 'priya', projects: ['crm_portal'] },
  { title: 'Refund email when a refund is processed', summary: 'Learners call support to ask about refunds.', dept: 'finance', requester: 'gaurav', projects: ['fees_api'] },
  { title: 'Auto-tag support tickets by course', summary: 'Support sorts 300 tickets a day by hand.', dept: 'support', requester: 'lata', projects: ['crm_portal'] },
  { title: 'Offer letter template: add joining checklist', summary: 'New joiners ask HR the same questions.', dept: 'hr', requester: 'omar', projects: ['admissions_app'] },
  { title: 'Fee schedule download as Excel', summary: 'Accounts rebuilds the schedule by hand every month.', dept: 'finance', requester: 'gaurav', projects: ['fees_api'] },
  { title: 'Application form: save and continue later', summary: 'Applicants drop off on long forms.', dept: 'admissions', requester: 'priya', projects: ['admissions_app'] },
  { title: 'Course completion nudges after 7 idle days', summary: 'Learners go quiet and drop out.', dept: 'support', requester: 'lata', projects: ['lms_portal'] },
];

const CHANNELS: Channel[] = ['email', 'gchat', 'request_app', 'meeting_notes'];
const PRIORITIES: Priority[] = ['normal', 'normal', 'normal', 'high', 'low'];

/** A new background request now and then, mostly in office hours. */
function maybeArrive(state: SimState, before: number, now: number): SimState {
  const hourBefore = Math.floor(before / HOUR);
  const hourNow = Math.floor(now / HOUR);
  if (hourNow === hourBefore) return state;
  const office = isOfficeHours(now);
  const r = nextRandom(state.seed);
  let s: SimState = { ...state, seed: r.seed };
  if (r.value > (office ? 0.32 : 0.06)) return s;
  const open = s.requests.filter((x) => x.status !== 'closed' && x.status !== 'not_taken').length;
  if (open > 34) return s;
  const t = pick(s.seed, ARRIVALS);
  const ch = pick(t.seed, CHANNELS);
  const pr = pick(ch.seed, PRIORITIES);
  s = { ...s, seed: pr.seed };
  const n = nextKeyNumber(s);
  const id = `r-${n}`;
  const native = s.era === 'unified';
  const requester = t.value.requester === 'asha-npc' ? 'lata' : t.value.requester;
  const req: RequestItem = {
    id,
    key: native ? `FD-${n}` : `TDRF-${n}`,
    title: t.value.title,
    summary: t.value.summary,
    kind: 'change',
    dept: t.value.dept,
    requesterId: requester,
    channel: ch.value,
    projects: t.value.projects,
    priority: pr.value,
    createdAt: now,
    dueAt: now + 21 * 24 * HOUR,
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
    focus: false,
    piiRedacted: 0,
    candidates: [{ id: `${id}-c1`, text: t.value.title, tag: 'new', evidence: 'Nothing like this in the feature catalogue or open requests.', picked: true }],
  };
  s = { ...s, requests: [req, ...s.requests] };
  s = addMessage(s, id, { type: 'NOTE', from: requester, to: 'intake', text: `New message by ${ch.value === 'gchat' ? 'Google Chat' : ch.value.replace('_', ' ')}: “${t.value.title}”.` });
  s = addFeed(s, 'agent', `New request by ${ch.value === 'gchat' ? 'Google Chat' : ch.value.replace('_', ' ')}: ${t.value.title}. Intake is on it.`, id, 'intake');
  return enterStep(s, id, 'intake');
}

/** Run the demo up to a target time (eg "skip the night"). */
export function advanceTo(state: SimState, target: number, npcIds: Record<string, string>): SimState {
  if (target <= state.now) return state;
  return tick(state, Math.round((target - state.now) / MINUTE), npcIds);
}
