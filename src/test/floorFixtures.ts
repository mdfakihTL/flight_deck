/** What FlightDeck's server sends (flight_deck_backend, src/delivery/view.ts), made up for tests. Plain JSON, used by unit and browser tests. */

export const NOW = Date.UTC(2026, 11, 24, 6, 0);
const MINUTE = 60_000;

type Obj = Record<string, unknown>;

export const serverMessage = (n: number, over: Obj = {}): Obj => ({ id: `m${n}`, at: NOW - (100 - n) * MINUTE, type: 'NOTE', from: 'fc', to: 'people', text: `Message ${n}`, ...over });
export const serverDoc = (n: number, kind: string, over: Obj = {}): Obj => ({ id: `a${n}`, kind, title: kind.toUpperCase(), version: 'v1', by: 'specs', at: NOW - 30 * MINUTE, lane: 'business', format: 'markdown', preview: `What the ${kind} says.`, ...over });

const EXTRAS: Obj = { jiraUrls: {}, stories: [], byHand: false, takeBack: null, canStop: true, canReopen: false, canRetry: false, serious: [] };

export const serverRequest = (over: Obj = {}, live: Obj = {}): Obj => ({
  id: 'REQ-1001', key: 'REQ-1001', title: 'Event reminders for alumni', summary: 'Alumni forget the events they signed up for.', kind: 'change', dept: 'ops', requesterId: 'asha', channel: 'gchat', projects: ['alumni'], priority: 'normal',
  createdAt: NOW - 120 * MINUTE, dueAt: NOW + 20 * 24 * 60 * MINUTE, stepId: 'h1', stepState: 'waiting', stepStartedAt: NOW - 20 * MINUTE, workPlanned: 0, workLeft: 0, stepCost: 0, status: 'tbd', approvals: [], jiraKeys: [], pipelineOn: true,
  touchedBy: ['asha'], awaitingConfirm: false, cost: 12.5, tokens: 71_000, nightMinutes: 0, reworkCount: 0, messages: [serverMessage(1, { type: 'NOTE', from: 'asha', to: 'intake', text: '“Remind alumni of events.”' }), serverMessage(2, { text: 'Gate H1 is open: waiting for Product owner.' })],
  artifacts: [serverDoc(7, 'tdrf_item', { title: 'Request write-up', by: 'requirements' })], focus: true, piiRedacted: 0, live: { ...EXTRAS, ...live }, ...over,
});

const NO_JOBS: Obj = { jobsDone: 0, readbackMatch: 0, firstPass: 0, avgMinutes: 0, costToday: 0, costMonth: 0, tokensMonth: 0, active: 0 };
export const serverAgent = (id: string, over: Obj = {}): Obj => ({ id, status: 'live', dailyCeiling: 1000, stats: NO_JOBS, ...over });
const AGENTS = ['intake', 'requirements', 'uxui', 'specs', 'devops', 'coding', 'testing', 'context-agent'];
const DEPTS = ['tech', 'ops', 'finance', 'admissions', 'support', 'hr'];

export const serverFloor = (over: Obj = {}): Obj => ({
  now: NOW, requests: [serverRequest()], agents: AGENTS.map((id) => serverAgent(id)),
  subagents: [{ id: 'dup-finder', live: true, callsMonth: 3, costPerCall: 0.2 }, { id: 'pii-shield', live: true, callsMonth: 1, costPerCall: 0 }, { id: 'branch-keeper', live: false, callsMonth: 0, costPerCall: 0 }],
  budgets: DEPTS.map((dept) => ({ dept, monthly: 0, policy: 'ask_head', requestCap: 0, spentMTD: 0, daily: [] })),
  org: { monthlyCap: 0, ratePerMTokens: 175, agentDailyCeiling: 1000, platformMonthly: 0, platformSpentMTD: 0 },
  feed: [{ id: 'f1', at: NOW - 20 * MINUTE, tone: 'agent', text: 'Requirements wrote up REQ-1001.', requestId: 'REQ-1001', actor: 'requirements' }], audit: [], names: {},
  connections: { agents: true, memory: true, jira: true, github: true, aws: false, testSites: [] }, ...over,
});
