import { z } from 'zod';
import type { ApiResult } from './api';

/** What every live request answer is checked with. A field that is new to this page is ignored; one an older server does not send yet gets a safe value. */

export const STAGES = [
  'analyse', 'clarify', 'brd_review', 'interview', 'design', 'design_review', 'plan', 'test_plan', 'release_plan', 'build', 'release', 'done', 'cancelled',
] as const;
export type Stage = (typeof STAGES)[number];

export const time = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'not a time').transform((s) => Date.parse(s));
export const stage = z.enum(STAGES);
export const via = z.enum(['flightdeck', 'jira']);

/** Keeps the rows that are right and drops one that is not, so a single odd row never blanks a page. */
export const listOf = <S extends z.ZodTypeAny>(schema: S) =>
  z.array(z.unknown()).default([]).transform((rows): z.output<S>[] => rows.flatMap((x) => {
    const r = schema.safeParse(x);
    return r.success ? [r.data as z.output<S>] : [];
  }));

const ODD = 'FlightDeck’s server sent something this page does not understand. Reload the page; if it stays, tell the FlightDeck super admin.';

/** The call's data in the shape the page expects, or a plain failure. */
export async function checked<S extends z.ZodTypeAny>(call: Promise<ApiResult<unknown>>, schema: S): Promise<ApiResult<z.output<S>>> {
  const r = await call;
  if (!r.ok) return r;
  const parsed = schema.safeParse(r.data);
  return parsed.success ? { ok: true, data: parsed.data as z.output<S> } : { ok: false, status: 200, code: 'unexpected_answer', message: ODD };
}

export const BASE = '/api/delivery';
export const requestUrl = (id: string): string => `${BASE}/requests/${encodeURIComponent(id)}`;

// ------------------------------------------------------------------ code for the stories

const Tests = z.object({ met: z.number(), notMet: z.number(), cannotTell: z.number(), total: z.number() });
export type TestCounts = z.output<typeof Tests>;

const outcome = z.enum(['met', 'not_met', 'cannot_tell']);
export type Outcome = z.output<typeof outcome>;

const Findings = z.object({
  summary: z.string().default(''),
  tests: Tests.nullable().default(null),
  requirements: listOf(z.object({ id: z.string(), verdict: outcome, why: z.string().default('') })),
  security: listOf(z.object({ severity: z.enum(['critical', 'high', 'medium', 'low']), file: z.string().default(''), quote: z.string().default(''), problem: z.string(), fix: z.string().default('') })),
  unasked: listOf(z.object({ file: z.string().default(''), what: z.string() })),
});
export type CodeFindings = z.output<typeof Findings>;
export type SecurityFinding = CodeFindings['security'][number];

const Inside = z.object({
  feedback: z.string().nullable().default(null),
  notes: z.array(z.string()).default([]),
  packages: listOf(z.object({ name: z.string(), why: z.string().default('') })),
  covers: listOf(z.object({ criterion: z.number(), test: z.string() })),
  findings: Findings.nullable().default(null),
  files: listOf(z.object({ path: z.string(), action: z.enum(['new', 'change']), lines: z.number() })),
  readRepository: z.boolean().default(false),
});
export type CodeInside = z.output<typeof Inside>;

export const CODE_STATUSES = ['asked', 'written', 'checked', 'approved', 'changes_requested', 'stopped'] as const;
export type CodeStatus = (typeof CODE_STATUSES)[number];

/** Only a web address becomes a link. */
export const webUrl = z.string().url().refine((u) => /^https?:\/\//i.test(u), 'not a web address');

/** One version of the code for one story. `inside` is null for a seat that does not see code. */
export const Code = z.object({
  ref: z.string(), version: z.number(), status: z.enum(CODE_STATUSES), autoRound: z.number().default(0), summary: z.string().nullable().default(null), verdict: z.enum(['pass', 'fail', 'unsure']).nullable().default(null),
  tests: Tests.nullable().default(null), askedBy: z.string().nullable().default(null), decidedBy: z.string().nullable().default(null), decidedVia: via.nullable().default(null), decidedAt: time.nullable().default(null),
  note: z.string().nullable().default(null), pullUrl: webUrl.nullable().catch(null), createdAt: time, checkedAt: time.nullable().default(null), inside: Inside.nullable().default(null), canDecide: z.boolean().default(false),
  /** Whether this person may take its approval back. */
  canTakeBack: z.boolean().default(false),
});
export type LiveCode = z.output<typeof Code>;

// ------------------------------------------------------------------ where the code lives

export const HOMES = ['github', 'aws'] as const;
const home = z.enum(HOMES);
/** A place FlightDeck can keep the code of a new project in. */
export const Home = z.object({ id: home, name: z.string(), connected: z.boolean() });
export type CodeHome = z.output<typeof Home>;

/** The new project this request is about. Its repository and address are null for a seat that does not see code. */
export const Place = z.object({
  name: z.string(), home, homeName: z.string(), connected: z.boolean(), made: z.boolean(), chosenBy: z.string().nullable().default(null), madeBy: z.string().nullable().default(null), madeAt: time.nullable().default(null),
  inTeamMemory: z.boolean().default(false), repository: z.string().nullable().default(null), url: webUrl.nullable().catch(null), branch: z.string().nullable().default(null),
  remembered: listOf(z.object({ kind: z.string(), text: z.string(), at: time })),
});
export type CodePlace = z.output<typeof Place>;

// ------------------------------------------------------------------ smoke and load tests

const checkShape = { id: z.union([z.string(), z.number()]).transform(String), target: z.string(), passed: z.boolean(), runBy: z.string().nullable().default(null), at: time };
const Smoke = z.object({
  ...checkShape, kind: z.literal('smoke'),
  result: z.object({ steps: listOf(z.object({ name: z.string(), path: z.string().default(''), passed: z.boolean(), status: z.number().nullable().default(null), ms: z.number(), problem: z.string().nullable().default(null) })) }),
});
const Load = z.object({
  ...checkShape, kind: z.literal('load'),
  result: z.object({
    requests: z.number(), failed: z.number(), errorRate: z.number(), p50: z.number(), p95: z.number(), max: z.number(), perSecond: z.number(), users: z.number(), seconds: z.number(),
    goal: z.object({ p95_ms: z.number(), max_error_rate: z.number() }).nullable().default(null), problems: z.array(z.string()).default([]),
  }),
});
export const Check = z.discriminatedUnion('kind', [Smoke, Load]);
export type LiveCheck = z.output<typeof Check>;
export type SmokeCheck = z.output<typeof Smoke>;
export type LoadCheck = z.output<typeof Load>;
export type CheckKind = LiveCheck['kind'];
