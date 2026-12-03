import { agentActiveIn, eraInfo } from '../domain/era';
import { artifactsForStep, branchName } from '../domain/engine/artifacts';
import { type SimState, STATE_VERSION } from '../domain/engine/state';
import { pickupMinutes } from '../domain/engine/steps';
import { SEED_GRAPH } from '../domain/graph/seed';
import { approversFor, scoreCommand } from '../domain/levels';
import { STEPS, stepById } from '../domain/pipeline';
import { DEFAULT_PERMISSIONS } from '../domain/roles';
import { addWorkingHours, DAY, HOUR, istParts, istTime, MINUTE } from '../domain/time';
import type {
  Agent,
  AgentStats,
  AgentStatus,
  AuditEntry,
  CaseMessage,
  CommandRequest,
  DeptBudget,
  DeptId,
  Era,
  FeedItem,
  OrgBudget,
  RequestItem,
  StepId,
  Subagent,
  SwitchBoard,
} from '../domain/types';
import { LATER_STATS, SEED_AGENTS } from './agents';
import { seedAutomations } from './automations';
import { AUTO_FIXES, AUTO_FIX_DEFAULTS, commandById } from './commands';
import { focusRequests } from './focusRequests';
import { seedLessons, seedRepos, seedTableCards } from './memory';
import { SEED_SUBAGENTS } from './subagents';

// ---------------------------------------------------------------- agents for an era

/**
 * The team's own builds join the pilot honestly: POA runs in shadow next to Intake and Requirements,
 * the Context Agent and the Architecture Agent (built ahead of Phase 2) are on trial. Later phases run them live.
 */
const PILOT_STATUS: Record<string, { status: AgentStatus; stats?: AgentStats }> = {
  poa: { status: 'shadow' },
  'context-agent': { status: 'trial' },
  architecture: { status: 'trial', stats: { jobsDone: 6, readbackMatch: 0.9, firstPass: 0.8, avgMinutes: 140, costToday: 0, costMonth: 380, tokensMonth: 2_170_000, active: 0 } },
};

function agentsFor(era: Era): Agent[] {
  return SEED_AGENTS.map((a) => {
    const pilot = era === 'pilot' ? PILOT_STATUS[a.id] : undefined;
    const active = agentActiveIn(a, era) || Boolean(pilot);
    if (!active) return { ...a, status: 'planned' as const, trust: 0 };
    const later = a.phase > 1 ? LATER_STATS[a.id] : undefined;
    const stats = pilot?.stats ?? later ?? a.stats;
    const trust = a.trust || Math.round(100 * (0.45 * stats.readbackMatch + 0.4 * stats.firstPass + 0.15 * Math.min(1, stats.jobsDone / 120)));
    return { ...a, status: pilot?.status ?? ('live' as const), stats, trust };
  });
}

function subagentsFor(agents: Agent[], era: Era): Subagent[] {
  return SEED_SUBAGENTS.map((s) => {
    const usedBy = agents.filter((a) => a.status !== 'planned' && a.subagentIds.includes(s.id)).map((a) => a.id);
    const live = s.phase <= Math.min(3, eraInfo(era).phase);
    return { ...s, usedBy, status: s.status === 'draft' ? 'draft' : live ? 'live' : 'planned' };
  });
}

// ---------------------------------------------------------------- money

const MONTHLY: Record<Era, Record<DeptId, number>> = {
  pilot: { tech: 6000, ops: 3500, finance: 2000, admissions: 2500, support: 1500, hr: 1000 },
  scale: { tech: 19000, ops: 11000, finance: 6500, admissions: 8000, support: 5000, hr: 3000 },
  company: { tech: 20000, ops: 24000, finance: 14000, admissions: 15000, support: 9000, hr: 5000 },
  unified: { tech: 22000, ops: 26000, finance: 15000, admissions: 16500, support: 10000, hr: 5500 },
};

const USED: Record<DeptId, number> = { tech: 0.55, ops: 0.48, finance: 0.41, admissions: 0.86, support: 0.39, hr: 0.22 };

function dailySeries(total: number, start: number, fullDays: number, seed: number): number[] {
  const weights: number[] = [];
  for (let d = 0; d < fullDays; d += 1) {
    const day = istParts(start + d * DAY).weekday;
    const weekend = day === 0 || day === 6;
    const wobble = 0.8 + ((seed * (d + 3) * 2654435761) % 1000) / 2500;
    weights.push((weekend ? 0.45 : 1) * wobble);
  }
  const sum = weights.reduce((s, w) => s + w, 0) || 1;
  return weights.map((w) => Math.round((total * w) / sum));
}

function budgetsFor(era: Era, t: number): { budgets: DeptBudget[]; org: OrgBudget } {
  const p = istParts(t);
  const monthStart = istTime(p.year, p.month, 1);
  const fullDays = p.day - 1;
  const budgets = (Object.keys(MONTHLY[era]) as DeptId[]).map((dept, i) => {
    const monthly = MONTHLY[era][dept];
    const spentMTD = Math.round(monthly * USED[dept]);
    const daily = dailySeries(spentMTD, monthStart, fullDays, i + 7);
    const fix = spentMTD - daily.reduce((s, v) => s + v, 0);
    if (daily.length) daily[daily.length - 1] += fix;
    const b: DeptBudget = {
      dept,
      monthly,
      spentMTD,
      policy: dept === 'tech' ? 'soft_limit' : dept === 'admissions' ? 'ask_head' : 'pause_non_urgent',
      requestCap: 1500,
      daily,
    };
    if (dept === 'admissions') b.topUp = { amount: Math.round(monthly * 0.4), by: 'priya', at: t - 3 * HOUR, status: 'pending' };
    return b;
  });
  const platformMonthly = era === 'pilot' ? 15000 : era === 'scale' ? 25000 : 30000;
  const cap = era === 'pilot' ? 35000 : era === 'scale' ? 80000 : era === 'company' ? 130000 : 145000;
  return {
    budgets,
    org: { monthlyCap: cap, ratePerMTokens: 175, agentDailyCeiling: 1000, platformMonthly, platformSpentMTD: Math.round(platformMonthly * 0.56) },
  };
}

// ---------------------------------------------------------------- background traffic

interface Bg {
  n: number;
  title: string;
  summary: string;
  dept: DeptId;
  requester: string;
  projects: string[];
  step: StepId | 'closed';
  ageDays: number;
}

const BACKGROUND: Bg[] = [
  { n: 1009, title: 'Lead source on the CRM dashboard', summary: 'Show where each lead came from.', dept: 'admissions', requester: 'priya', projects: ['crm_portal'], step: 'closed', ageDays: 16 },
  { n: 1011, title: 'Learner ID card download', summary: 'Learners download their ID card.', dept: 'support', requester: 'lata', projects: ['lms_portal'], step: 'closed', ageDays: 15 },
  { n: 1013, title: 'Fee waiver code on the invoice', summary: 'Show waiver codes on invoices.', dept: 'finance', requester: 'gaurav', projects: ['fees_api'], step: 'closed', ageDays: 13 },
  { n: 1014, title: 'Exam centre change request form', summary: 'Learners ask to change exam centre.', dept: 'ops', requester: 'lata', projects: ['lms_portal'], step: 'closed', ageDays: 12 },
  { n: 1018, title: 'HR onboarding checklist in the portal', summary: 'New joiners see their checklist.', dept: 'hr', requester: 'omar', projects: ['admissions_app'], step: 'closed', ageDays: 11 },
  { n: 1020, title: 'Counsellor targets on the leaderboard', summary: 'Weekly targets per counsellor.', dept: 'admissions', requester: 'priya', projects: ['crm_portal'], step: 'release', ageDays: 9 },
  { n: 1024, title: 'Payment link expiry reminder', summary: 'Remind before a payment link expires.', dept: 'finance', requester: 'gaurav', projects: ['fees_api'], step: 'h5', ageDays: 8 },
  { n: 1026, title: 'Ticket auto-close after 7 quiet days', summary: 'Close support tickets with no reply.', dept: 'support', requester: 'lata', projects: ['crm_portal'], step: 'test', ageDays: 7 },
  { n: 1028, title: 'Application status SMS opt-out', summary: 'Applicants can stop status SMS.', dept: 'admissions', requester: 'priya', projects: ['admissions_app'], step: 'h4', ageDays: 7 },
  { n: 1031, title: 'Centre-wise revenue report', summary: 'Monthly revenue per centre.', dept: 'finance', requester: 'gaurav', projects: ['fees_api'], step: 'build', ageDays: 6 },
  { n: 1034, title: 'Leave balance widget for staff', summary: 'Staff see leave balance on home.', dept: 'hr', requester: 'omar', projects: ['admissions_app'], step: 'branch', ageDays: 5 },
  { n: 1039, title: 'Document checklist per university', summary: 'Ops sees each university’s checklist.', dept: 'ops', requester: 'lata', projects: ['enrolment_ops'], step: 'spec', ageDays: 4 },
  { n: 1044, title: 'Course recommendation on the dashboard', summary: 'Suggest the next course to learners.', dept: 'support', requester: 'lata', projects: ['lms_portal'], step: 'h2', ageDays: 3 },
  { n: 1049, title: 'Duplicate lead merge', summary: 'Merge leads with the same phone.', dept: 'admissions', requester: 'priya', projects: ['crm_portal'], step: 'research', ageDays: 2 },
  { n: 1053, title: 'Bulk invoice download for B2B clients', summary: 'Download all invoices for a client.', dept: 'finance', requester: 'gaurav', projects: ['fees_api'], step: 'h1', ageDays: 1.5 },
  { n: 1056, title: 'Holiday calendar in the LMS', summary: 'Learners see centre holidays.', dept: 'ops', requester: 'lata', projects: ['lms_portal'], step: 'intake', ageDays: 0.2 },
];

const SIGNERS: Record<string, string> = { product_owner: 'kiran', tech_lead: 'nisha', developer: 'aditya', qa: 'sneha', manager: 'deepak' };

function historyMessages(r: RequestItem, upTo: StepId | 'closed', start: number, end: number): CaseMessage[] {
  const steps = STEPS.filter((s) => (upTo === 'closed' ? true : s.order < stepById(upTo).order));
  const span = Math.max(1, steps.length);
  const out: CaseMessage[] = [{ id: `${r.id}-h0`, at: start, type: 'NOTE', from: r.requesterId, to: 'intake', text: `New message: “${r.title}”.` }];
  steps.forEach((s, i) => {
    const at = start + ((end - start) * (i + 1)) / (span + 1);
    if (s.kind === 'agent') {
      const who = s.id === 'build' && r.buildWay === 'A' ? r.builderId ?? 'aditya' : s.agentIds?.[0] ?? 'fc';
      out.push({ id: `${r.id}-h${i}a`, at, type: 'DONE', from: who, to: 'fc', text: `Done: ${s.label.toLowerCase()}.` });
    } else if (s.kind === 'gate' && s.signatures) {
      for (const g of s.signatures) {
        const role = g.roles[0];
        let by = SIGNERS[role] ?? r.requesterId;
        if (g.key === 'requester' || (s.gate === 'H5' && g.key === 'business')) by = r.requesterId;
        if (s.gate === 'H6' && g.key === 'dev') by = r.builderId ?? 'aditya';
        if (s.gate === 'H4' && by === r.builderId) by = 'nisha';
        out.push({ id: `${r.id}-h${i}${g.key}`, at, type: 'DECISION', from: by, to: 'fc', text: `${s.gate} · ${g.label}: ${s.options?.[0] ?? 'OK'}` });
      }
    } else {
      out.push({ id: `${r.id}-h${i}c`, at, type: 'ACK', from: 'fc', to: r.requesterId, text: 'Closed with links to the release. The requester was told.' });
    }
  });
  return out;
}

function backgroundRequests(t: number, keyOf: (n: number) => string): RequestItem[] {
  return BACKGROUND.map((b, idx) => {
    const id = `r-${b.n}`;
    const created = t - b.ageDays * DAY;
    const closed = b.step === 'closed';
    const stepId: StepId = b.step === 'closed' ? 'close' : b.step;
    const step = stepById(stepId);
    const prefix = { lms_portal: 'LMS', fees_api: 'FEE', crm_portal: 'CRM', admissions_app: 'ADM', enrolment_ops: 'ENR' }[b.projects[0]] ?? 'TECH';
    const pastJira = step.order > stepById('h2').order;
    const builder = idx % 2 === 0 ? 'aditya' : 'nisha';
    const way: 'A' | 'B' = idx % 3 === 0 ? 'A' : 'B';
    const r: RequestItem = {
      id,
      key: keyOf(b.n),
      title: b.title,
      summary: b.summary,
      kind: 'change',
      dept: b.dept,
      requesterId: b.requester,
      channel: (['email', 'gchat', 'request_app', 'meeting_notes'] as const)[idx % 4],
      projects: b.projects,
      priority: idx % 5 === 0 ? 'high' : 'normal',
      createdAt: created,
      dueAt: created + 21 * DAY,
      stepId,
      stepState: closed ? 'done' : step.kind === 'gate' ? 'waiting' : 'working',
      stepStartedAt: t - Math.min(b.ageDays * DAY * 0.3, 20 * HOUR),
      workLeft: step.kind === 'gate' ? pickupMinutes(id, stepId) : 20 + (idx * 13) % 50,
      workPlanned: step.kind === 'gate' ? pickupMinutes(id, stepId) : 60 + (idx * 7) % 60,
      stepCost: step.kind === 'agent' ? 40 + (idx * 11) % 50 : 0,
      status: closed ? 'closed' : step.statusOnEnter,
      approvals: [],
      jiraKeys: pastJira || closed ? [`${prefix}-${240 + idx * 3}`] : [],
      pipelineOn: true,
      touchedBy: [b.requester],
      builderId: step.order > stepById('h3').order || closed ? builder : undefined,
      buildWay: step.order > stepById('h3').order || closed ? way : undefined,
      cost: Math.round(40 + 330 * (step.order / 14)),
      tokens: 0,
      nightMinutes: Math.round(60 + step.order * 40),
      reworkCount: idx % 4 === 1 && step.order > 10 ? 1 : 0,
      messages: [],
      artifacts: [],
      focus: false,
      piiRedacted: idx % 6 === 2 ? 1 : 0,
      outcome: closed ? 'Released and closed' : undefined,
    };
    const finish = closed ? created + (3.2 + (idx % 3) * 1.4) * DAY : t - 30 * MINUTE;
    const withBranch = r.jiraKeys.length && step.order > stepById('branch').order ? { ...r, branch: branchName(r) } : r;
    const tokens = Math.round((withBranch.cost / 175) * 1_000_000);
    const past = STEPS.filter((s) => closed || s.order < step.order);
    let seq = 0;
    const artifacts = past.flatMap((s) => artifactsForStep(s.id, { ...withBranch, artifacts: [] }, finish, () => `${id}-x${(seq += 1)}`));
    return {
      ...withBranch,
      tokens,
      stepStartedAt: closed ? finish : withBranch.stepStartedAt,
      messages: historyMessages(withBranch, closed ? 'closed' : stepId, created, finish),
      artifacts,
    };
  });
}

// ---------------------------------------------------------------- approvals by impact (seeded)

function crFor(id: string, commandId: string, detail: string, askedBy: string, t: number, ageH: number, extra: Partial<CommandRequest> = {}): CommandRequest {
  const cmd = commandById(commandId);
  const factors = cmd?.factors ?? { where: 3, undo: 3, data: 3, reach: 3, cost: 0 };
  const scored = scoreCommand(factors, { floor: cmd?.floor, ownerList: cmd?.ownerList, switchable: cmd?.switchable });
  const askedAt = t - ageH * HOUR;
  return {
    id,
    commandId,
    detail,
    askedBy,
    askedAt,
    factors,
    level: scored.level,
    needs: approversFor(scored.level, factors),
    approvals: [],
    status: 'pending',
    dueBy: addWorkingHours(t, scored.level === 2 ? 3 : scored.level === 3 ? 8 : 16),
    ...extra,
  };
}

function commandRequestsFor(era: Era, t: number): CommandRequest[] {
  const list: CommandRequest[] = [
    crFor('cr-l2', 'promote_uat', 'Promote LMS-305 (attendance export) to UAT', 'devops', t, 11, { requestId: 'r-1033', authorId: 'aditya' }),
    crFor('cr-l3', 'big_spend', 'Load-test sandbox for admission season: 2 days, cap ₹12,000', 'devops', t, 16, { cost: 12000 }),
    crFor('cr-l4', 'iam_change', 'Give the Testing agent a read-only role on the UAT database', 'devops', t, 20),
  ];
  if (eraInfo(era).phase >= 3) {
    list.push(crFor('cr-l3pd', 'touch_personal_data', 'Prepare the university submission batch: 214 enrolment files (personal data leaves TLE)', 'batch-preparer', t, 5));
    list.push(crFor('cr-l4msg', 'bulk_message_students', 'Send the approved “documents missing” reminder to 1,240 students', 'student-chaser', t, 3));
  }
  return list;
}

// ---------------------------------------------------------------- switches, audit, feed

function switchesFor(): SwitchBoard {
  const board: SwitchBoard = {};
  for (const p of ['lms_portal', 'fees_api', 'crm_portal', 'admissions_app']) {
    board[p] = Object.fromEntries(AUTO_FIXES.map((f) => [f.id, { ...AUTO_FIX_DEFAULTS[f.id] }]));
  }
  // One project the manager hasn't switched production rollback on for yet (mission).
  board.fees_api = { ...board.fees_api, rollback_smoke: { dev: true, uat: true, master: false } };
  return board;
}

function auditFor(t: number): AuditEntry[] {
  const rows: Omit<AuditEntry, 'id'>[] = [
    { at: t - 25 * MINUTE, actor: 'poa', actorKind: 'agent', action: 'Model call refused by the provider: 429 insufficient_quota. Run paused, state kept.', target: 'TDRF-1053', result: 'blocked', detail: 'Provider account out of credits. Fix: credits, or switch the backend through ask_ai().' },
    { at: t - 3 * HOUR, actor: 'architecture', actorKind: 'agent', action: 'Asked an interview round (ask_questions) instead of deciding: B Shape', target: 'TDRF-1065', result: 'pending', level: 0 },
    { at: t - 6 * HOUR, actor: 'context-agent', actorKind: 'agent', action: 'Read crm_portal with GetFolder/GetFile and replaced repo-context.md (read-only role)', target: 'crm_portal', result: 'ok', level: 0 },
    { at: t - 9 * MINUTE, actor: 'pii-shield', actorKind: 'system', action: 'Checked a Google Chat message at intake: nothing to remove', target: 'TDRF-1060', result: 'ok', control: 'E1' },
    { at: t - 2 * HOUR, actor: 'devops', actorKind: 'agent', action: 'Re-indexed fees_api@dev after merge (in progress)', target: 'fees_api', result: 'pending' },
    { at: t - 5 * HOUR, actor: 'testing', actorKind: 'agent', action: 'Ran hidden acceptance tests 4/4 on LMS-305', target: 'TDRF-1033', result: 'ok', level: 0 },
    { at: t - 7 * HOUR, actor: 'devops', actorKind: 'agent', action: 'Nightly scan: 8 repos, schema of dev, uat and production', result: 'ok' },
    { at: t - 7 * HOUR - 5 * MINUTE, actor: 'devops', actorKind: 'agent', action: 'Drift found: uat has an index that dev doesn’t (crm_portal)', result: 'ok' },
    { at: t - 9 * HOUR, actor: 'devops', actorKind: 'agent', action: 'Scan gate: a personal-data pattern (phone number) found in a test fixture; PR blocked', target: 'ADM-251', result: 'blocked', control: 'E3', detail: 'Custom Gitleaks rule for Indian phone numbers.' },
    { at: t - 9 * HOUR - 30 * MINUTE, actor: 'coding', actorKind: 'agent', action: 'Asked for “drop_table” (not in the catalogue): blocked and sent to L3', target: 'TDRF-1031', result: 'blocked', level: 3 },
    { at: t - 11 * HOUR, actor: 'cost-meter', actorKind: 'system', action: 'Admissions passed 80% of its monthly AI budget', result: 'ok', detail: 'Alert sent to the department head and Finance.' },
    { at: t - 13 * HOUR, actor: 'specs', actorKind: 'agent', action: 'Asked the product owner a question (UNABLE) instead of guessing', target: 'TDRF-1044', result: 'pending' },
    { at: t - 15 * HOUR, actor: 'pii-shield', actorKind: 'system', action: 'Blocked a CSV attachment of student records at intake; asked for a reference instead', target: 'TDRF-1053', result: 'blocked', control: 'E1' },
    { at: t - 20 * HOUR, actor: 'devops', actorKind: 'agent', action: 'Asked for L4: read-only role on the UAT database for the Testing agent', result: 'pending', level: 4 },
    { at: t - 26 * HOUR, actor: 'rohan', actorKind: 'person', role: 'product_owner', action: 'Answered an agent question: email and app only (no SMS)', target: 'TDRF-1042', result: 'ok' },
    { at: t - 3 * DAY, actor: 'pii-shield', actorKind: 'system', action: 'Removed a phone number at intake', target: 'TDRF-1042', result: 'ok', control: 'E1' },
    { at: t - 3 * DAY - HOUR, actor: 'farah', actorKind: 'person', role: 'tech_lead', action: 'Approved table card lead_activities', result: 'ok' },
  ];
  return rows.map((r, i) => ({ id: `au-seed-${i}`, ...r }));
}

function feedFor(t: number): FeedItem[] {
  const rows: Omit<FeedItem, 'id'>[] = [
    { at: t - 25 * MINUTE, tone: 'warn', text: 'POA (shadow) stopped at requirement analysis: its model account returned 429 insufficient_quota. Flight Control kept its runs; ask_ai() would switch it to Bedrock India.', actor: 'poa' },
    { at: t - 3 * HOUR, tone: 'agent', text: 'Architecture Agent (trial) asked Farah round 2 of its interview on TDRF-1065: modular monolith recommended.', requestId: 'r-1065', actor: 'architecture' },
    { at: t - 6 * HOUR, tone: 'agent', text: 'Context Agent (trial) refreshed repo-context.md for crm_portal after the 4be21c9 push. Read-only: no writes to CodeCommit.', actor: 'context-agent' },
    { at: t - 9 * MINUTE, tone: 'agent', text: 'Intake split Asha’s Google Chat message into 3 needs: 1 new, 1 already exists, 1 already asked for.', requestId: 'r-1060', actor: 'intake' },
    { at: t - 40 * MINUTE, tone: 'agent', text: 'Requirements agent filed TDRF-1056 overnight for Lata: holiday calendar in the LMS.', actor: 'requirements' },
    { at: t - 2 * HOUR, tone: 'agent', text: 'fees_api@dev merged; the graph is re-indexing (about 10 minutes behind).', actor: 'devops' },
    { at: t - 5 * HOUR, tone: 'good', text: 'Testing agent: LMS-305 passed in dev at 3:40 AM. Waiting for an L2 yes to promote to UAT.', requestId: 'r-1033', actor: 'testing' },
    { at: t - 7 * HOUR, tone: 'agent', text: 'Nightly scan: 8 repos re-indexed, 1 drift found between dev and uat, no carded table changed.', actor: 'devops' },
    { at: t - 9 * HOUR, tone: 'warn', text: 'Scan gate blocked ADM-251: a phone number in a test fixture (control E3). Fix drafted.', actor: 'devops' },
    { at: t - 9 * HOUR - 50 * MINUTE, tone: 'agent', text: 'UX/UI agent revised the TDRF-1042 mockup overnight after Rohan’s comment (v2).', requestId: 'r-1042', actor: 'uxui' },
    { at: t - 11 * HOUR, tone: 'warn', text: 'Admissions passed 80% of its AI budget (admission season). Priya asked Finance for a top-up.', actor: 'cost-meter' },
    { at: t - 13 * HOUR, tone: 'agent', text: 'The Coding agent asked Kabir a question on TDRF-1047 instead of guessing. That request waits; others carry on.', requestId: 'r-1047', actor: 'coding' },
    { at: t - 22 * HOUR, tone: 'agent', text: 'Specs & Architect finished TDRF-1042 at 11 PM Sunday: BRD v3, tech spec, hidden tests by QA’s agent.', requestId: 'r-1042', actor: 'specs' },
    { at: t - 2 * DAY, tone: 'agent', text: 'Saturday: Requirements agent found TDRF-1051 is 82% like TDRF-0987, and why that one was closed.', requestId: 'r-1051', actor: 'requirements' },
  ];
  return rows.map((r, i) => ({ id: `fd-seed-${i}`, ...r }));
}

// ---------------------------------------------------------------- assemble

export function buildScenario(era: Era): SimState {
  const info = eraInfo(era);
  const t = info.startsAt;
  const native = info.mode === 'native';
  const keyOf = (n: number): string => (native ? `FD-${n}` : `TDRF-${n}`);
  const legacy = (r: RequestItem): RequestItem => (native ? { ...r, legacyKey: r.key.replace('FD-', 'TDRF-') } : r);
  const agents = agentsFor(era);
  const subagents = subagentsFor(agents, era);
  const { budgets, org } = budgetsFor(era, t);
  const requests = [...focusRequests(t, keyOf), ...backgroundRequests(t, keyOf)].map(legacy);
  const fri6pm = t - 2 * DAY - 14 * HOUR - 50 * MINUTE;
  return {
    version: STATE_VERSION,
    era,
    now: t,
    seed: 20270118,
    seq: 1000,
    requests,
    agents,
    subagents,
    commandRequests: commandRequestsFor(era, t),
    budgets,
    org,
    switches: switchesFor(),
    automations: seedAutomations(t),
    perms: DEFAULT_PERMISSIONS,
    lessons: seedLessons(t),
    tableCards: seedTableCards(),
    repos: seedRepos(t),
    graph: SEED_GRAPH,
    audit: auditFor(t),
    feed: feedFor(t),
    nightCounter: { since: fri6pm, agentSteps: 41, messages: 312, cost: 2380 },
  };
}
