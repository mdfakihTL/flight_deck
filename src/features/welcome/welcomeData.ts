import { DEMO_DATA } from '../../config/demoData';
import type { Role } from '../../domain/types';

/** Copy and numbers for the story page. Figures marked * are estimates until the Auditor validates the baseline. */

export interface SeatGroup {
  label: string;
  lane: 'business' | 'build' | 'test' | 'leadership' | 'platform';
  roles: Role[];
}

export const SEAT_GROUPS: SeatGroup[] = [
  { label: 'Business & UAT', lane: 'business', roles: ['requester', 'product_owner'] },
  { label: 'Build', lane: 'build', roles: ['developer', 'tech_lead', 'manager'] },
  { label: 'Test', lane: 'test', roles: ['qa'] },
  { label: 'Leadership', lane: 'leadership', roles: ['head_of_tech', 'finance'] },
  { label: 'Platform & safety', lane: 'platform', roles: ['admin', 'security', 'cloud'] },
];

/** What each seat sees first: one plain line. */
export const SEAT_SEES: Record<Role, string> = {
  requester: 'Ask in plain words, pick what to take up, and accept it in UAT.',
  product_owner: 'Triage with duplicates already found, then approve the BRD and a clickable mockup.',
  developer: '/agent build and /confirm, review others’ code — and find you can’t approve your own.',
  tech_lead: 'Approve tech specs, review code, and teach every agent a lesson.',
  qa: 'The hidden tests builders never see, and sign-off with evidence.',
  manager: 'Say yes to production (L3) and switch on auto-rollback.',
  head_of_tech: 'The owner key for L4, the company AI cap and the whole crew.',
  finance: 'Department AI budgets, forecasts and top-ups.',
  admin: 'Build and import agents, share subagents, set who can do what.',
  security: 'Proof that privacy safeguards fired, and the second key on personal data.',
  cloud: 'The second key on IAM, secrets and network changes, and sandboxes.',
};

export interface KeyNumber {
  id: string;
  before: string;
  after: string;
  label: string;
  note: string;
  estimate?: boolean;
}

export const KEY_NUMBERS: KeyNumber[] = [
  { id: 'age', before: '23 days', after: '≤10 days', label: 'Average age of an open request', note: 'Live TDRF dashboard, 23 Nov 2026', estimate: true },
  { id: 'handoffs', before: '9', after: '0', label: 'Hand-offs done by hand', note: 'Flight Control routes every hand-off' },
  { id: 'rework', before: '2', after: '≤1', label: 'Rework loops per request', note: 'BRD check, mockup sign-off, tests first' },
  { id: 'cost', before: '₹990', after: '≤₹1,000', label: 'A day for all 7 agents · ceiling per agent per day', note: 'Expected spend vs. the hard ceiling', estimate: true },
  { id: 'value', before: '₹0', after: '₹38.8 lakh', label: 'Net value to TLE, live run + 3 years', note: '₹49.8 lakh of staff time for ₹11.0 lakh of agents · Finance’s rate card, pilot volume', estimate: true },
  { id: 'capacity', before: '2×', after: '3×', label: 'Capacity on pipeline work', note: 'Committed → target with Phase 2 agents', estimate: true },
];

export interface Beat {
  id: 'today' | 'tomorrow' | 'safely';
  eyebrow: string;
  title: string;
  body: string;
}

export const BEATS: Beat[] = [
  {
    id: 'today',
    eyebrow: 'Today',
    title: 'The work stops when people do.',
    body: 'Every request waits for a person at every step, even steps that need no judgement. After 6 PM nothing moves, so work sleeps 15 hours a day.',
  },
  {
    id: 'tomorrow',
    eyebrow: 'Tomorrow',
    title: 'Agents carry the work. People make every decision.',
    body: 'Agents work through the night and read back every hand-off, the way a pilot reads back a clearance. People decide at seven gates. Flight Control — plain rules, not AI — routes everything.',
  },
  {
    id: 'safely',
    eyebrow: 'Safely',
    title: 'Fast, but never out of control.',
    body: 'Walls keep builders and checkers apart, approvals scale with the impact of an action, every department has an AI budget, agents share one memory of the code, and a black box records everything.',
  },
];

export interface SafetyPoint {
  id: string;
  title: string;
  body: string;
  to: string;
  icon: 'walls' | 'levels' | 'budgets' | 'memory' | 'audit';
}

export const SAFETY: SafetyPoint[] = [
  { id: 'walls', title: 'Walls between lanes', body: 'Business, build, test and UAT. Builders never see the hidden tests; nobody approves their own work.', to: '/rules', icon: 'walls' },
  { id: 'levels', title: 'Approval by impact', body: 'L0 to L4, like a shop: the cashier rings up a sale, the manager approves a refund, only the owner closes the store.', to: '/rules', icon: 'levels' },
  { id: 'budgets', title: 'AI budgets per department', body: 'Each department has a monthly AI budget; every agent stops for the day at ₹1,000.', to: '/budgets', icon: 'budgets' },
  { id: 'memory', title: 'One project memory', body: 'A graph of the code and database tells agents what a change touches before they write a line.', to: '/memory', icon: 'memory' },
  { id: 'audit', title: 'A black box', body: 'Every message, command and decision is recorded, including the moments a safeguard fired.', to: '/audit', icon: 'audit' },
];

export interface TourStop {
  to: string;
  title: string;
  body: string;
  icon: 'inbox' | 'case' | 'crew' | 'fuel' | 'graph';
}

export const TOUR: TourStop[] = [
  { to: '/approvals', title: 'The morning list', body: 'Everything waiting for your yes, sorted by due date.', icon: 'inbox' },
  DEMO_DATA
    ? { to: '/requests/r-1042', title: 'A case file', body: 'One request: every hand-off, readback and decision.', icon: 'case' }
    : { to: '/delivery', title: 'Live requests', body: 'Say what you need, answer the agents’ questions, and follow every step.', icon: 'case' },
  { to: '/crew', title: 'The crew map', body: 'Agents, subagents and walls, in harmony.', icon: 'crew' },
  { to: '/budgets', title: 'AI budgets', body: 'Fuel per department, with forecasts and top-ups.', icon: 'fuel' },
  { to: '/memory', title: 'Project memory', body: 'Ask the graph what else a change touches.', icon: 'graph' },
];

/** The handshake every agent follows (readback protocol). */
export const READBACK_FLOW = ['HAND-OFF', 'READBACK', 'CONFIRM', 'WORKING', 'DONE', 'ACK'] as const;
