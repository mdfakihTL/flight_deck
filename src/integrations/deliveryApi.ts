import { z } from 'zod';
import { apiCall, apiFile, type ApiResult } from './api';
import { BASE, Check, checked, Code, Home, listOf, Place, requestUrl, stage, time, via } from './deliveryShapes';

/**
 * Live requests, on FlightDeck's server: five agents work them, people decide, and Jira stays
 * in step. The server holds the rules; every answer is checked here before the page uses it.
 */

export type { CheckKind, CodeFindings, CodeHome, CodeInside, CodePlace, CodeStatus, LiveCheck, LiveCode, LoadCheck, Outcome, SecurityFinding, SmokeCheck, Stage, TestCounts } from './deliveryShapes';
export { STAGES } from './deliveryShapes';

export const DOC_KINDS = ['brd', 'mockup', 'architecture', 'test_plan', 'release_plan'] as const;
export type DocKind = (typeof DOC_KINDS)[number];
export const STORY_STATUSES = ['todo', 'doing', 'done', 'removed'] as const;
export type StoryStatus = (typeof STORY_STATUSES)[number];
export type MoveTo = Exclude<StoryStatus, 'removed'>;

const jiraRef = z.object({ key: z.string(), url: z.string().url() }).nullable();

const Waiting = z.object({
  by: z.enum(['agent', 'people', 'nobody']), who: z.string(), what: z.string(), since: time, working: z.boolean(), problem: z.string().nullable(), stopped: z.boolean(),
});

const cardShape = {
  id: z.string(), title: z.string(), askedBy: z.string(), mine: z.boolean(), origin: via, stage, stageLabel: z.string(), onHold: z.boolean(), waiting: Waiting, yourTurn: z.boolean(),
  /** Code that waits for a person's review, and the earlier request this one repeats. */
  toReview: z.number().default(0), duplicateOf: z.string().nullable().default(null),
  jira: jiraRef, createdAt: time, updatedAt: time,
};
const Count = z.object({ done: z.number(), total: z.number() });
const Card = z.object({ ...cardShape, stories: Count });
export type RequestCard = z.output<typeof Card>;

const Activity = z.object({
  id: z.union([z.string(), z.number()]).transform(String), requestId: z.string(), title: z.string().optional(), at: time, kind: z.string(), by: z.enum(['person', 'agent', 'flight_control']),
  name: z.string(), via, text: z.string(), from: stage.nullable().catch(null), to: stage.nullable().catch(null), data: z.record(z.unknown()).nullable().default(null),
});
export type ActivityLine = z.output<typeof Activity>;

const Life = z.object({
  stage, label: z.string(), plain: z.string(), who: z.string(), state: z.enum(['done', 'now', 'next', 'skipped']), entered: time.nullable(), left: time.nullable(), ms: z.number(), visits: z.number(),
  finishedBy: z.string().nullable(),
});
export type LifeStep = z.output<typeof Life>;

const Question = z.object({
  id: z.string(), stage: z.string(), kind: z.enum(['question', 'readback']), round: z.number(), roundTitle: z.string().nullable(), seq: z.number(), question: z.string(), why: z.string().nullable(),
  options: z.array(z.object({ label: z.string(), description: z.string().default(''), recommended: z.boolean().default(false) })), multi: z.boolean(),
  /** The answer decides whether the request goes on: one of the options, with words next to it if they like. */
  mustPick: z.boolean().default(false),
  answer: z.object({ selected: z.array(z.string()).default([]), other: z.string().default(''), byDefault: z.boolean().optional() }).nullable(),
  answeredBy: z.string().nullable(), answeredVia: via.nullable(), answeredAt: time.nullable(),
});
export type LiveQuestion = z.output<typeof Question>;

const Compliance = z.object({ agreed: z.number(), checked: z.number(), met: z.number(), exceptions: z.number() }).passthrough();
const count = z.number().optional().catch(undefined);
/** What the test plan and the release plan say about themselves, in numbers. */
const planMeta = {
  hiddenTests: count, smoke: z.array(z.unknown()).optional().catch(undefined), load: z.object({ users: z.number(), seconds: z.number() }).passthrough().optional().catch(undefined),
  uat: z.array(z.string()).optional().catch(undefined), not_testable: z.array(z.string()).optional().catch(undefined), steps: count, awsChanges: count,
};
const Doc = z.object({
  kind: z.enum(DOC_KINDS), version: z.number(), title: z.string(), format: z.enum(['markdown', 'html']), status: z.enum(['draft', 'approved', 'changes_requested', 'superseded']), decidedBy: z.string().nullable(),
  decidedVia: via.nullable(), decidedAt: time.nullable(), note: z.string().nullable(), createdAt: time,
  meta: z.object({ compliance: Compliance.optional().catch(undefined), memoryChecked: z.boolean().optional().catch(undefined), ...planMeta }).passthrough().catch({}),
});
export type LiveDoc = z.output<typeof Doc>;

const Story = z.object({
  ref: z.string(), title: z.string(), status: z.enum(STORY_STATUSES), origin: via, updatedAt: time,
  detail: z.object({
    description: z.string().default(''), project: z.string().default(''), size: z.string().default(''), requirements: z.array(z.string()).default([]), acceptance: z.array(z.string()).default([]),
    tests: z.array(z.string()).default([]), dependsOn: z.array(z.string()).default([]),
  }),
  jira: z.object({ key: z.string(), url: z.string().url(), status: z.string().nullable() }).nullable(),
});
export type LiveStory = z.output<typeof Story>;

const Run = z.object({
  id: z.union([z.string(), z.number()]).transform(String), agent: z.string(), job: z.string(), status: z.string(), error: z.string().nullable(), tries: z.number(), ms: z.number().nullable(), at: time,
  memory: z.object({ asked: z.boolean().optional(), question: z.string().optional(), text: z.string().optional(), confidence: z.string().optional(), failed: z.array(z.unknown()).optional() }).nullable().catch(null),
  context: z.object({ sources: z.array(z.object({ id: z.string(), title: z.string() })).default([]), chars: z.number().default(0) }).nullable().catch(null),
  past: z.object({ requests: z.array(z.object({ id: z.string(), title: z.string() })).default([]) }).nullable().catch(null),
  /** What the agent looked up by itself while it worked. Null when that is not for this seat, or not known. */
  tools: z.array(z.object({ tool: z.string(), plain: z.string(), ok: z.boolean(), input: z.string().default('') })).nullable().catch(null),
});
export type LiveRun = z.output<typeof Run>;

const JiraItem = z.object({ role: z.string(), ref: z.string().nullable(), key: z.string(), url: z.string().url(), status: z.string().nullable(), summary: z.string().nullable(), gone: z.boolean() });
export type JiraItem = z.output<typeof JiraItem>;

const Decision = z.object({ id: z.string(), name: z.string(), choice: z.string(), why: z.string().default(''), by: z.enum(['requirements', 'default', 'person']), person: z.string().optional() });
export type DesignDecision = z.output<typeof Decision>;

/** A decision this person may take back, with what that sets aside. */
const Back = z.object({
  to: z.enum(['brd_review', 'interview', 'design_review', 'release']), label: z.string(), by: z.string().nullable().default(null), at: time.nullable().default(null),
  drops: z.array(z.string()).default([]), keeps: z.array(z.string()).default([]), needsReason: z.boolean().default(false),
});
export type BackStep = z.output<typeof Back>;

const Detail = z.object({
  ...cardShape,
  /** Whether this person may open the request it repeats. */
  duplicateMayOpen: z.boolean().default(true),
  source: z.string(),
  needsDesign: z.boolean().nullable(),
  design: z.object({ decisions: listOf(Decision), assumptions: z.array(z.string()).default([]), openQuestions: z.array(z.string()).default([]), confirmed: z.boolean() }),
  lifecycle: listOf(Life),
  questions: listOf(Question),
  documents: listOf(Doc),
  stories: listOf(Story),
  storyCount: Count,
  code: listOf(Code),
  checks: listOf(Check),
  checkTargets: z.array(z.string()).default([]),
  repository: z.string().nullable().default(null),
  codePlace: Place.nullable().catch(null),
  homes: listOf(Home),
  activity: listOf(Activity),
  runs: listOf(Run),
  jiraItems: listOf(JiraItem),
  jiraWaiting: z.boolean(),
  /** The nearest first. */
  back: listOf(Back),
  can: z.object({
    answer: z.boolean(), decide: z.boolean(), hold: z.boolean(), cancel: z.boolean(), reopen: z.boolean(), retry: z.boolean(), change: z.boolean(), moveStories: z.boolean(),
    askCode: z.boolean().default(false), makeRepository: z.boolean().default(false), openPull: z.boolean().default(false), runChecks: z.boolean().default(false), release: z.boolean().default(false),
  }),
});
export type LiveRequest = z.output<typeof Detail>;

const Listing = z.object({
  requests: listOf(Card), activity: listOf(Activity), agentsConnected: z.boolean(), jiraConnected: z.boolean(), can: z.object({ raise: z.boolean(), seeAll: z.boolean() }),
});
export type LiveListing = z.output<typeof Listing>;

const One = z.object({ request: Detail }).transform((d) => d.request);

/** One change to a request. The answer is the request as it then stands. */
export const act = (id: string, what: string, body: unknown): Promise<ApiResult<LiveRequest>> => checked(apiCall(`${requestUrl(id)}/${what}`, { method: 'POST', body }), One);

export const loadListing = (signal?: AbortSignal): Promise<ApiResult<LiveListing>> => checked(apiCall(`${BASE}/requests`, signal ? { signal } : {}), Listing);
export const loadRequest = (id: string, signal?: AbortSignal): Promise<ApiResult<LiveRequest>> => checked(apiCall(requestUrl(id), signal ? { signal } : {}), One);

export interface NewRequest {
  title: string;
  text: string;
  files: { name: string; text: string }[];
  /** Made once per form, so a double click raises one request. */
  key: string;
}
export const raiseRequest = (body: NewRequest): Promise<ApiResult<LiveRequest>> => checked(apiCall(`${BASE}/requests`, { method: 'POST', body }), One);

const ReadFiles = z.object({
  files: listOf(z.object({ name: z.string(), text: z.string(), cut: z.boolean(), masked: z.number() })),
  failed: listOf(z.object({ name: z.string(), reason: z.string() })),
});
export type FilesRead = z.output<typeof ReadFiles>;
export function readFiles(files: readonly File[]): Promise<ApiResult<FilesRead>> {
  const form = new FormData();
  files.forEach((f) => form.append('files', f, f.name));
  return checked(apiCall(`${BASE}/read-files`, { method: 'POST', form }), ReadFiles);
}

export interface GivenAnswer {
  questionId: string;
  selected: string[];
  other: string;
}
export const answerRequest = (id: string, answers: GivenAnswer[], assumeRest: boolean): Promise<ApiResult<LiveRequest>> => act(id, 'answer', { answers, assumeRest });

export interface GivenDecision {
  doc: 'brd' | 'architecture';
  version: number;
  approve: boolean;
  note: string;
  needsDesign?: boolean;
}
export const decideRequest = (id: string, d: GivenDecision): Promise<ApiResult<LiveRequest>> => act(id, 'decide', d);
/** `seen`: the newest line of the activity the person had in front of them. The server refuses when somebody did something after it. */
export const goBack = (id: string, b: { to: BackStep['to']; seen: string; note: string }): Promise<ApiResult<LiveRequest>> => act(id, 'back', b);
export const holdRequest = (id: string, on: boolean, reason: string): Promise<ApiResult<LiveRequest>> => act(id, 'hold', { on, reason });
export const cancelRequest = (id: string, reason: string): Promise<ApiResult<LiveRequest>> => act(id, 'cancel', { reason });
export const reopenRequest = (id: string): Promise<ApiResult<LiveRequest>> => act(id, 'reopen', {});
export const retryRequest = (id: string): Promise<ApiResult<LiveRequest>> => act(id, 'retry', {});
export const commentOn = (id: string, text: string): Promise<ApiResult<LiveRequest>> => act(id, 'comment', { text });
export const changeRequest = (id: string, title: string, text: string): Promise<ApiResult<LiveRequest>> => act(id, 'change', { title, text });
export const moveStory = (id: string, ref: string, status: MoveTo): Promise<ApiResult<LiveRequest>> => act(id, 'story', { ref, status });

const Body = z.object({ kind: z.enum(DOC_KINDS), version: z.number(), format: z.enum(['markdown', 'html']), body: z.string() });
export type DocBody = z.output<typeof Body>;
export const loadDocument = (id: string, kind: DocKind, version: number, signal?: AbortSignal): Promise<ApiResult<DocBody>> =>
  checked(apiCall(`${requestUrl(id)}/documents/${kind}/${version}`, signal ? { signal } : {}), Body);
export type FileFormat = 'docx' | 'md' | 'html';
export const downloadDocument = (id: string, kind: DocKind, version: number, format: FileFormat): Promise<ApiResult<Blob>> =>
  apiFile(`${requestUrl(id)}/documents/${kind}/${version}/file?format=${format}`);

// ------------------------------------------------------------------ the Jira link (super admin)

const Link = z.object({
  connected: z.boolean(), missing: z.array(z.string()).default([]), problem: z.string().nullable().default(null),
  seats: listOf(z.object({ id: z.number(), name: z.string(), role: z.string() })),
  people: listOf(z.object({ accountId: z.string(), name: z.string(), userId: z.number().nullable() })),
  projectKey: z.string().default(''), projectUrl: z.string().url().optional(), webhook: z.boolean().default(false), everySeconds: z.number().default(0),
  state: z.object({ lastOkAt: time.nullable(), lastError: z.string().nullable(), lastErrorAt: time.nullable() }).nullable(),
});
export type JiraLink = z.output<typeof Link>;
const Synced = z.object({ ran: z.boolean(), read: z.number(), wrote: z.number(), problems: z.array(z.string()).default([]) });
export type SyncResult = z.output<typeof Synced>;

export const loadJiraLink = (signal?: AbortSignal): Promise<ApiResult<JiraLink>> => checked(apiCall(`${BASE}/jira`, signal ? { signal } : {}), Link);
export const linkJiraPerson = (accountId: string, userId: number | null): Promise<ApiResult<{ accountId: string; userId: number | null }>> =>
  checked(apiCall(`${BASE}/jira/people`, { method: 'POST', body: { accountId, userId } }), z.object({ accountId: z.string(), userId: z.number().nullable() }));
export const syncJira = (): Promise<ApiResult<SyncResult>> => checked(apiCall(`${BASE}/jira/sync`, { method: 'POST' }), Synced);
