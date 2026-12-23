import { z } from 'zod';
import { apiCall, type ApiResult } from './api';
import { act, type LiveRequest } from './deliveryApi';
import { checked, listOf, requestUrl, type CheckKind, type CodeHome } from './deliveryShapes';

/** From the stories to an accepted release: code for a story, its review, the tests of a test site, and the release gate. */

type Answer = Promise<ApiResult<LiveRequest>>;

export const askForCode = (id: string, refs: readonly string[], note: string): Answer => act(id, 'code', { refs, note });

/** Makes the private repository of a new project. Another name or place than was chosen goes with it. */
export const makeRepository = (id: string, change: { name?: string; home?: CodeHome['id'] }): Answer => act(id, 'repository', change);

export interface CodeReview {
  ref: string;
  version: number;
  approve: boolean;
  note: string;
}
export const decideCode = (id: string, d: CodeReview): Answer => act(id, 'code/decide', d);
/** The approval was not meant: the code waits for a review again. */
export const undoCode = (id: string, ref: string, version: number): Answer => act(id, 'code/back', { ref, version });
/** Takes a story back from the agents. */
export const stopCode = (id: string, ref: string): Answer => act(id, 'code/stop', { ref });
export const openPull = (id: string, ref: string): Answer => act(id, 'code/pull', { ref });

export interface ReleaseDecision {
  /** The newest release plan this person could read. 0 when there is none. */
  version: number;
  approve: boolean;
  note: string;
  /** The stories that go back to the build. */
  reopen: readonly string[];
  /** Since when the result this person looks at has waited. One that went back and came again meanwhile is refused. */
  since: number;
}
/** The server compares `since` with its own words for that time, which are always the full ISO form. */
export const decideRelease = (id: string, { since, ...d }: ReleaseDecision): Answer => act(id, 'release', { ...d, since: new Date(since).toISOString() });

/** Runs a smoke or load test from the server, against a test site set up there. The answer comes when it is over. */
export const runCheck = (id: string, kind: CheckKind, target: string): Answer => act(id, 'check', { kind, target });

const HiddenResult = z.object({
  test: z.string(), requirement: z.string().default(''), title: z.string(), verdict: z.enum(['met', 'not_met', 'cannot_tell']), file: z.string().nullable().default(null), quote: z.string().nullable().default(null), why: z.string().default(''),
});
const Full = z.object({
  ref: z.string(), version: z.number(),
  files: listOf(z.object({ path: z.string(), action: z.enum(['new', 'change']), content: z.string() })),
  /** Null says "not for this seat". */
  hiddenResults: z.array(z.unknown()).nullable().default(null).transform((rows) => (rows === null ? null : listOf(HiddenResult).parse(rows))),
});
export type HiddenResult = z.output<typeof HiddenResult>;
export type CodeInFull = z.output<typeof Full>;
export type CodeFile = CodeInFull['files'][number];

export const loadCode = (id: string, ref: string, version: number, signal?: AbortSignal): Promise<ApiResult<CodeInFull>> =>
  checked(apiCall(`${requestUrl(id)}/code/${encodeURIComponent(ref)}/${version}`, signal ? { signal } : {}), Full);
