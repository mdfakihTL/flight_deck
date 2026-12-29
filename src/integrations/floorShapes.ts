import { z } from 'zod';
import type { RequestItem } from '../domain/types';
import { listOf } from './checked';

/**
 * What the real floor (FlightDeck's server, GET /api/floor) sends: the shapes of src/domain/types.ts, checked field
 * by field. An odd row is dropped, so one bad request never blanks the page.
 */

const DEPTS = ['tech', 'ops', 'finance', 'admissions', 'support', 'hr'] as const;
const ROLES = ['requester', 'product_owner', 'tech_lead', 'developer', 'qa', 'manager', 'head_of_tech', 'finance', 'admin', 'security', 'cloud'] as const;
const STEP_IDS = ['intake', 'h0', 'research', 'h1', 'spec', 'h2', 'branch', 'h3', 'build', 'h4', 'test', 'h5', 'h6', 'release', 'close'] as const;
const STATUSES = ['captured', 'submitted', 'tbd', 'open', 'spec_draft', 'spec_approved', 'in_jira', 'branch_ready', 'in_build', 'in_review', 'in_dev', 'in_uat', 'accepted', 'released', 'closed', 'not_taken'] as const;
const KINDS = [
  'candidates', 'tdrf_item', 'brd', 'mockup', 'spec', 'acceptance', 'hidden_tests', 'test_plan', 'context_pack', 'branch', 'code_diff', 'agent_prompts', 'scan_summary', 'test_report', 'uat_guide', 'release_notes', 'rollback_point',
] as const;

const dept = z.enum(DEPTS);
const role = z.enum(ROLES);
const lane = z.enum(['business', 'build', 'test', 'uat', 'platform']);
/** The super admin has no role of its own on the floor: it shows as the pipeline owner. */
const anyRole = z.string().transform((r) => (ROLES as readonly string[]).includes(r) ? (r as (typeof ROLES)[number]) : 'admin');
/** Links are shown to people, so only web addresses get through. */
const link = z.string().url().refine((u) => /^https?:\/\//i.test(u));

const Message = z.object({
  id: z.string(), at: z.number(), from: z.string(), to: z.string(), text: z.string(), tech: z.string().optional(), via: z.literal('jira').optional(),
  type: z.enum(['HANDOFF', 'READBACK', 'CONFIRM', 'CORRECT', 'UNABLE', 'WORKING', 'DONE', 'ACK', 'HOLD', 'RESUME', 'ESCALATE', 'DECISION', 'COMMAND', 'NOTE']),
});
const Doc = z.object({ id: z.string(), kind: z.enum(KINDS), title: z.string(), version: z.string(), by: z.string(), at: z.number(), lane, preview: z.string().default(''), format: z.enum(['markdown', 'html']).default('markdown') });
const Approval = z.object({ signatureKey: z.string(), personaId: z.string(), role: anyRole, at: z.number(), choice: z.string(), note: z.string().optional() });
const Need = z.object({ id: z.string(), text: z.string(), tag: z.enum(['exists', 'partly', 'requested', 'new']), evidence: z.string().default(''), picked: z.boolean(), joins: z.string().optional() });
const Question = z.object({ fromAgentId: z.string(), toRole: role, text: z.string(), why: z.string().optional(), options: z.array(z.string()).optional(), askedAt: z.number() , fixed: z.boolean().optional() });
const buildState = z.enum(['passed', 'failed', 'running']);
const Build = z.object({ state: z.union([buildState, z.literal('unknown')]), checks: listOf(z.object({ name: z.string(), state: buildState, url: link.optional().catch(undefined) })), unread: z.boolean().optional().catch(undefined) });
const NO_EXTRAS = { jiraUrls: {}, stories: [], byHand: false, takeBack: null, canStop: false, canReopen: false, canRetry: false, serious: [], packages: [], canKeepTogether: false };
const Extras = z.object({
  jiraUrls: z.record(z.string(), link).catch({}), pullUrl: link.optional().catch(undefined), stories: listOf(z.object({ ref: z.string(), title: z.string(), status: z.enum(['todo', 'doing', 'done']), key: z.string().optional() })),
  byHand: z.boolean().default(false), takeBack: z.object({ gate: z.string(), stage: z.string() }).nullable().default(null), canStop: z.boolean().default(false), canReopen: z.boolean().default(false), canRetry: z.boolean().default(false),
  serious: listOf(z.object({ severity: z.enum(['critical', 'high']), file: z.string(), problem: z.string() })),
  packages: listOf(z.object({ name: z.string(), version: z.string().nullable(), why: z.string(), warning: z.string().optional(), runsAtInstall: z.boolean().optional() })), canKeepTogether: z.boolean().default(false),
  build: Build.nullable().default(null).catch(null), splitFrom: z.string().optional(), duplicateOf: z.string().optional(),
});

const amount = z.number().default(0);
export const RequestShape = z.object({
  id: z.string(), key: z.string(), title: z.string(), summary: z.string().default(''), kind: z.enum(['change', 'bug', 'question']), dept: dept.catch('tech'), requesterId: z.string(),
  channel: z.enum(['email', 'gchat', 'request_app', 'meeting_notes', 'mochi', 'tdrf', 'jira', 'codecommit', 'alarm']).catch('request_app'), projects: z.array(z.string()).default([]), priority: z.enum(['low', 'normal', 'high', 'urgent']).catch('normal'),
  createdAt: z.number(), dueAt: z.number(), stepId: z.enum(STEP_IDS), stepState: z.enum(['readback', 'working', 'waiting', 'question', 'hold', 'done']), stepStartedAt: z.number(), workLeft: amount, workPlanned: amount, stepCost: amount,
  status: z.enum(STATUSES), approvals: listOf(Approval), jiraKeys: z.array(z.string()).default([]), branch: z.string().optional(), pipelineOn: z.boolean().default(true), touchedBy: z.array(z.string()).default([]),
  builderId: z.string().optional(), buildWay: z.enum(['A', 'B']).optional(), awaitingConfirm: z.boolean().default(false), cost: amount, tokens: amount, nightMinutes: amount, reworkCount: amount, messages: listOf(Message), artifacts: listOf(Doc),
  question: Question.optional(), focus: z.boolean().default(true), holdReason: z.string().optional(), piiRedacted: amount, outcome: z.string().optional(), candidates: z.array(Need).optional(), live: Extras.default(NO_EXTRAS),
}).transform((r): RequestItem => r);

const Stats = z.object({ jobsDone: amount, readbackMatch: amount, firstPass: amount, avgMinutes: amount, costToday: amount, costMonth: amount, tokensMonth: amount, active: amount });
export const FloorAgentShape = z.object({ id: z.string(), status: z.enum(['live', 'paused', 'resting', 'draft']), dailyCeiling: z.number(), perJobCap: z.number().optional(), stats: Stats });
export const FloorSubagentShape = z.object({ id: z.string(), live: z.boolean(), callsMonth: amount, costPerCall: amount });

const Budget = z.object({
  dept, monthly: amount, spentMTD: amount, policy: z.enum(['pause_non_urgent', 'ask_head', 'soft_limit']), requestCap: amount, daily: z.array(z.number()).default([]),
  topUp: z.object({ amount: z.number(), by: z.string(), at: z.number(), status: z.enum(['pending', 'approved', 'rejected']) }).optional(),
});
const Org = z.object({ monthlyCap: amount, ratePerMTokens: z.number(), agentDailyCeiling: z.number(), platformMonthly: amount, platformSpentMTD: amount });
const Feed = z.object({ id: z.string(), at: z.number(), tone: z.enum(['agent', 'person', 'system', 'warn', 'good', 'bad']), text: z.string(), requestId: z.string().optional(), actor: z.string().optional() });
const level = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
const Audit = z.object({
  id: z.string(), at: z.number(), actor: z.string(), actorKind: z.enum(['person', 'agent', 'system']), role: role.optional().catch(undefined), action: z.string(), target: z.string().optional(), level: level.optional().catch(undefined),
  result: z.enum(['ok', 'blocked', 'pending', 'undone']), detail: z.string().optional(), control: z.string().optional(),
});
const OFF = { agents: false, memory: false, jira: false, github: false, aws: false, testSites: [] };
const Connections = z.object({ agents: z.boolean(), memory: z.boolean(), jira: z.boolean(), github: z.boolean(), aws: z.boolean(), testSites: z.array(z.string()).default([]) });
const Names = z.record(z.string(), z.string()).catch({});

const AuditCounts = z.object({ total: z.number(), blocked: z.number(), safeguards: z.number(), decisions: z.number(), byControl: listOf(z.object({ control: z.string(), count: z.number() })) });
const NO_COUNTS = { total: 0, blocked: 0, safeguards: 0, decisions: 0, byControl: [] };

export const FloorShape = z.object({
  requests: listOf(RequestShape), agents: listOf(FloorAgentShape), subagents: listOf(FloorSubagentShape), budgets: listOf(Budget), org: Org, feed: listOf(Feed), audit: listOf(Audit), auditCounts: AuditCounts.catch(NO_COUNTS), names: Names, connections: Connections.catch(OFF),
});
export const OneRequestShape = z.object({ request: RequestShape, names: Names });
export const DocBodyShape = z.object({ id: z.string(), format: z.enum(['markdown', 'html']), body: z.string() });

export type Floor = z.output<typeof FloorShape>;
export type OneRequest = z.output<typeof OneRequestShape>;
export type DocBody = z.output<typeof DocBodyShape>;
export type FloorConnections = z.output<typeof Connections>;
