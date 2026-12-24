import { DEMO_DATA } from '../config/demoData';
import type { Channel, GateId, Priority, RecipePhase, StatusId, StepDef, StepId } from './types';

/**
 * The request pipeline: the Blueprint's twelve stages, flattened into steps that each
 * have one kind of actor (an agent, a person at a gate, or Flight Control itself).
 */
const DESIGN: StepDef[] = [
  {
    id: 'intake', order: 0, kind: 'agent', label: 'Capture the ask', recipe: 'capture', lane: 'business',
    plain: 'The Intake agent sorts the message into changes, bugs or questions and checks each need against what already exists.',
    statusOnEnter: 'captured', agentIds: ['intake'], workMinutes: [6, 14], costRange: [18, 32],
  },
  {
    id: 'h0', order: 1, kind: 'gate', gate: 'H0', label: 'Requester picks the items', recipe: 'capture', lane: 'business',
    plain: 'The requester ticks the needs to take up. Each one gets its own case file.',
    statusOnEnter: 'captured', statusOnExit: 'submitted',
    signatures: [{ key: 'requester', label: 'Requester', roles: ['requester'], permission: 'gate.H0' }],
    options: ['Submit picked items', 'Not now'],
  },
  {
    id: 'research', order: 2, kind: 'agent', label: 'Research and file', recipe: 'prepare', lane: 'business',
    plain: 'The Requirements agent writes a request people can decide on in one read: problem, research, owner, size, impacted projects.',
    statusOnEnter: 'submitted', statusOnExit: 'tbd', agentIds: ['requirements'], workMinutes: [25, 60], costRange: [40, 70],
  },
  {
    id: 'h1', order: 3, kind: 'gate', gate: 'H1', label: 'Triage', recipe: 'decide', lane: 'business',
    plain: 'The product owner decides: open it, close it with a reason, or merge it with an existing request.',
    statusOnEnter: 'tbd', statusOnExit: 'open',
    signatures: [{ key: 'po', label: 'Product owner', roles: ['product_owner'], permission: 'gate.H1' }],
    options: ['Open it', 'Merge with existing', 'Close with a reason'],
  },
  {
    id: 'spec', order: 4, kind: 'agent', label: 'Write the specs and mockup', recipe: 'prepare', lane: 'build',
    plain: 'The Specs & Architect agent writes the BRD, tech specs and test plan; the UX/UI agent makes a clickable mockup; QA’s agent writes hidden tests from the BRD.',
    statusOnEnter: 'open', statusOnExit: 'spec_draft', agentIds: ['specs', 'uxui', 'testing'], workMinutes: [70, 140], costRange: [95, 150],
  },
  {
    id: 'h2', order: 5, kind: 'gate', gate: 'H2', label: 'Approve and push to JIRA', recipe: 'decide', lane: 'business',
    plain: 'The product owner approves the BRD and mockup; the tech lead approves the tech spec. Then the stories go to JIRA.',
    statusOnEnter: 'spec_draft', statusOnExit: 'in_jira',
    signatures: [
      { key: 'business', label: 'Product owner', roles: ['product_owner'], permission: 'gate.H2.business' },
      { key: 'tech', label: 'Tech lead', roles: ['tech_lead'], permission: 'gate.H2.tech' },
    ],
    options: ['Approve', 'Ask for changes'],
  },
  {
    id: 'branch', order: 6, kind: 'agent', label: 'Prepare the branch', recipe: 'do', lane: 'build',
    plain: 'The AWS DevOps agent creates the feature branch and puts the spec pack and context.md inside it.',
    statusOnEnter: 'in_jira', statusOnExit: 'branch_ready', agentIds: ['devops'], workMinutes: [4, 10], costRange: [8, 16],
  },
  {
    id: 'h3', order: 7, kind: 'gate', gate: 'H3', label: 'Choose how to build', recipe: 'decide', lane: 'build',
    plain: 'The developer builds with their own AI assistant (Way A), or types /agent build and confirms the readback (Way B).',
    statusOnEnter: 'branch_ready', statusOnExit: 'in_build',
    signatures: [{ key: 'dev', label: 'Developer', roles: ['developer', 'tech_lead'], permission: 'gate.H3' }],
    options: ['Way B: /agent build', 'Way A: I’ll build it'],
  },
  {
    id: 'build', order: 8, kind: 'agent', label: 'Build', recipe: 'do', lane: 'build',
    plain: 'Code and unit tests are written to the spec and the DevOps standards, on the story branch only.',
    statusOnEnter: 'in_build', statusOnExit: 'in_review', agentIds: ['coding'], workMinutes: [90, 200], costRange: [70, 120],
  },
  {
    id: 'h4', order: 9, kind: 'gate', gate: 'H4', label: 'Review, merge, scan gate', recipe: 'check', lane: 'build',
    plain: 'A developer who did not write it reviews the pull request. After the merge, Gitleaks, Semgrep and Trivy scan it before dev.',
    statusOnEnter: 'in_review', statusOnExit: 'in_dev',
    signatures: [{ key: 'reviewer', label: 'Reviewer (not the author)', roles: ['developer', 'tech_lead'], permission: 'gate.H4' }],
    options: ['Approve and merge', 'Request changes'],
  },
  {
    id: 'test', order: 10, kind: 'agent', label: 'Test in dev, promote to UAT', recipe: 'check', lane: 'test',
    plain: 'Testing agents run functional, integration, smoke and the hidden acceptance tests, then regression, load and security in UAT.',
    statusOnEnter: 'in_dev', statusOnExit: 'in_uat', agentIds: ['testing'], workMinutes: [60, 150], costRange: [55, 95],
  },
  {
    id: 'h5', order: 11, kind: 'gate', gate: 'H5', label: 'Accept in UAT', recipe: 'check', lane: 'uat',
    plain: 'QA signs off the evidence and the requester checks it is what they asked for, using a plain “how to check it” guide.',
    statusOnEnter: 'in_uat', statusOnExit: 'accepted',
    signatures: [
      { key: 'qa', label: 'QA', roles: ['qa'], permission: 'gate.H5.qa' },
      { key: 'business', label: 'Requester', roles: ['requester'], permission: 'gate.H5.business' },
    ],
    options: ['Accept', 'Found a problem'],
  },
  {
    id: 'h6', order: 12, kind: 'gate', gate: 'H6', label: 'Release to production', recipe: 'check', lane: 'build',
    plain: 'The developer agrees the release with their manager (L3). The rollback image is kept before every deploy.',
    statusOnEnter: 'accepted', statusOnExit: 'accepted',
    signatures: [
      { key: 'dev', label: 'Developer', roles: ['developer', 'tech_lead'], permission: 'gate.H6.dev' },
      { key: 'manager', label: 'Manager', roles: ['manager'], permission: 'gate.H6.manager' },
    ],
    options: ['Release', 'Not yet'],
  },
  {
    id: 'release', order: 13, kind: 'agent', label: 'Deploy and watch', recipe: 'check', lane: 'build',
    plain: 'The AWS DevOps agent retags the rollback image, deploys through the scan gate, smoke-tests and writes release notes.',
    statusOnEnter: 'accepted', statusOnExit: 'released', agentIds: ['devops'], workMinutes: [15, 35], costRange: [12, 24],
  },
  {
    id: 'close', order: 14, kind: 'auto', label: 'Close, tell, learn', recipe: 'check', lane: 'platform',
    plain: 'Flight Control closes the item, tells the requester in the channel they used, and the graph learns the new feature.',
    statusOnEnter: 'released', statusOnExit: 'closed',
  },
];

/** What a step really does on the real floor, where the design describes more than is connected today. */
const FOR_REAL: Partial<Record<StepId, string>> = {
  branch: 'The AWS DevOps agent prepares the spec pack and context.md, and the branch they go on when a repository is connected.',
  h4: 'A developer who did not write it reviews the change. It was read for secrets and security problems already; the project’s own pipeline scans it after the merge.',
  test: 'The Testing agent reads the code against the hidden acceptance tests and writes the guide for whoever accepts it. It does not run anything: your team puts it on the test site.',
  release: 'The AWS DevOps agent writes the steps to go live, the way back and the release notes. Your team carries them out and says when it is live.',
  close: 'Flight Control closes the item, and the person who asked sees it here.',
};
export const STEPS: StepDef[] = DEMO_DATA ? DESIGN : DESIGN.map((s) => ({ ...s, plain: FOR_REAL[s.id] ?? s.plain }));

const STEP_INDEX: Record<StepId, StepDef> = Object.fromEntries(STEPS.map((s) => [s.id, s])) as Record<StepId, StepDef>;

export function stepById(id: StepId): StepDef {
  return STEP_INDEX[id];
}

export function nextStepId(id: StepId): StepId | undefined {
  const i = STEPS.findIndex((s) => s.id === id);
  return STEPS[i + 1]?.id;
}

export function gateStep(gate: GateId): StepDef {
  const s = STEPS.find((x) => x.gate === gate);
  if (!s) throw new Error(`No step for gate ${gate}`);
  return s;
}

/** 0–1 progress through the whole pipeline. */
export function progressOf(id: StepId): number {
  return stepById(id).order / (STEPS.length - 1);
}

export interface StatusInfo {
  id: StatusId;
  label: string;
  tone: 'neutral' | 'business' | 'build' | 'test' | 'uat' | 'good' | 'muted';
}

export const STATUSES: Record<StatusId, StatusInfo> = {
  captured: { id: 'captured', label: 'Captured', tone: 'business' },
  submitted: { id: 'submitted', label: 'Submitted', tone: 'business' },
  tbd: { id: 'tbd', label: 'TBD', tone: 'business' },
  open: { id: 'open', label: 'Open', tone: 'business' },
  spec_draft: { id: 'spec_draft', label: 'Spec draft', tone: 'build' },
  spec_approved: { id: 'spec_approved', label: 'Spec approved', tone: 'build' },
  in_jira: { id: 'in_jira', label: 'In JIRA', tone: 'build' },
  branch_ready: { id: 'branch_ready', label: 'Branch ready', tone: 'build' },
  in_build: { id: 'in_build', label: 'In build', tone: 'build' },
  in_review: { id: 'in_review', label: 'In review', tone: 'build' },
  in_dev: { id: 'in_dev', label: 'In dev', tone: 'test' },
  in_uat: { id: 'in_uat', label: 'In UAT', tone: 'uat' },
  accepted: { id: 'accepted', label: 'Accepted', tone: 'uat' },
  released: { id: 'released', label: 'Released', tone: 'good' },
  closed: { id: 'closed', label: 'Closed', tone: 'muted' },
  not_taken: { id: 'not_taken', label: 'Not taken up', tone: 'muted' },
};

export const STATUS_ORDER: StatusId[] = [
  'captured', 'submitted', 'tbd', 'open', 'spec_draft', 'spec_approved', 'in_jira', 'branch_ready',
  'in_build', 'in_review', 'in_dev', 'in_uat', 'accepted', 'released', 'closed',
];

export interface RecipeInfo {
  id: RecipePhase;
  label: string;
  plain: string;
}

export const RECIPE: RecipeInfo[] = [
  { id: 'capture', label: 'Capture', plain: 'Take the ask in, wherever it starts.' },
  { id: 'prepare', label: 'Prepare', plain: 'Research and write it up, overnight.' },
  { id: 'decide', label: 'Decide', plain: 'People decide, with everything in one read.' },
  { id: 'do', label: 'Do', plain: 'Build it to the spec and the standards.' },
  { id: 'check', label: 'Check', plain: 'Prove it, accept it, release it, learn.' },
];

export interface ChannelInfo {
  id: Channel;
  label: string;
  icon: string;
  /** Step a request joins at when it starts here (the Blueprint’s join map). */
  joinsAt: StepId;
}

export const CHANNELS: Record<Channel, ChannelInfo> = {
  email: { id: 'email', label: 'Email', icon: 'mail', joinsAt: 'intake' },
  gchat: { id: 'gchat', label: 'Google Chat', icon: 'message-circle', joinsAt: 'intake' },
  request_app: { id: 'request_app', label: 'Request app', icon: 'smartphone', joinsAt: 'intake' },
  meeting_notes: { id: 'meeting_notes', label: 'Meeting notes', icon: 'notebook-pen', joinsAt: 'intake' },
  mochi: { id: 'mochi', label: 'Mochi', icon: 'sparkles', joinsAt: 'intake' },
  tdrf: { id: 'tdrf', label: 'Filed in TDRF', icon: 'file-text', joinsAt: 'h1' },
  jira: { id: 'jira', label: 'Filed in JIRA', icon: 'trello', joinsAt: 'spec' },
  codecommit: { id: 'codecommit', label: 'Branch pushed by hand', icon: 'git-branch', joinsAt: 'build' },
  alarm: { id: 'alarm', label: 'Production alarm', icon: 'siren', joinsAt: 'build' },
};

export const PRIORITIES: Record<Priority, { label: string; weight: number }> = {
  low: { label: 'Low', weight: 0 },
  normal: { label: 'Normal', weight: 1 },
  high: { label: 'High', weight: 2 },
  urgent: { label: 'Urgent', weight: 3 },
};

export const GATE_INFO: Record<GateId, { label: string; who: string }> = {
  H0: { label: 'H0 · Pick', who: 'Requester' },
  H1: { label: 'H1 · Triage', who: 'Product owner' },
  H2: { label: 'H2 · Approve spec', who: 'PO + tech lead' },
  H3: { label: 'H3 · Build choice', who: 'Developer' },
  H4: { label: 'H4 · Code review', who: 'Another developer' },
  H5: { label: 'H5 · UAT accept', who: 'QA + requester' },
  H6: { label: 'H6 · Release', who: 'Developer + manager' },
};
