import type { CodeFindings, CodeStatus, LiveCheck, LiveCode, LiveDoc, LiveRequest, LiveStory, LoadCheck, Outcome, SecurityFinding, TestCounts } from '../integrations/deliveryApi';
import type { Pill } from './delivery';

/** The code for the stories, its checks and the release, as plain functions: what is newest, what may be asked, and what it all says in plain words. */

// ------------------------------------------------------------------ versions

/** Every version of the code for one story, newest first. */
export const versionsOf = (code: readonly LiveCode[], ref: string): LiveCode[] => code.filter((c) => c.ref === ref).sort((a, b) => b.version - a.version);

const WITH_AGENTS: readonly CodeStatus[] = ['asked', 'written'];
/** An agent has it, or a person has to look at it. Nothing new can be asked until that is settled. */
const UNDER_WAY: readonly CodeStatus[] = [...WITH_AGENTS, 'checked'];

export const isUnderWay = (c: LiveCode | undefined): boolean => c !== undefined && UNDER_WAY.includes(c.status);

/** The stories the Coding agent can be asked for now: open ones it is not already at work on. */
export function askable(stories: readonly LiveStory[], code: readonly LiveCode[]): LiveStory[] {
  return stories.filter((s) => (s.status === 'todo' || s.status === 'doing') && !isUnderWay(versionsOf(code, s.ref)[0]));
}

/** Of those, the ones to ask for in one go. Code a person approved stays the newest version, unless somebody asks for that story by itself. */
export const askableTogether = (stories: readonly LiveStory[], code: readonly LiveCode[]): LiveStory[] =>
  askable(stories, code).filter((s) => versionsOf(code, s.ref)[0]?.status !== 'approved');

// ------------------------------------------------------------------ words

const CODE_WORD: Readonly<Record<CodeStatus, Pill>> = {
  asked: { tone: 'accent', word: 'Being written' },
  written: { tone: 'accent', word: 'Being checked' },
  checked: { tone: 'person', word: 'Waits for review' },
  approved: { tone: 'good', word: 'Code approved' },
  changes_requested: { tone: 'warn', word: 'Changes asked' },
  stopped: { tone: 'neutral', word: 'Stopped' },
};

export function codePill(c: Pick<LiveCode, 'status' | 'canDecide'>): Pill {
  return c.status === 'checked' && c.canDecide ? { tone: 'warn', word: 'Waits for your review' } : CODE_WORD[c.status];
}

/** What the Testing agent made of the code. It always says that the code was read, as nothing was run. */
export function verdictOf(c: Pick<LiveCode, 'verdict' | 'tests'>): Pill | null {
  if (c.verdict === null) return null;
  if (c.verdict === 'unsure' && c.tests?.total === 0) return { tone: 'warn', word: 'The Testing agent read this code, but had nothing to check it against.' };
  const said: Readonly<Record<'pass' | 'fail' | 'unsure', Pill>> = {
    pass: { tone: 'good', word: 'The Testing agent read this code and found nothing wrong.' },
    fail: { tone: 'bad', word: 'The Testing agent read this code and found something wrong.' },
    unsure: { tone: 'warn', word: 'The Testing agent read this code and could not tell for every test.' },
  };
  return said[c.verdict];
}
export const NOT_RUN = 'The code was read, not run.';

/** A story added by hand can have no test and no "done when". Then nobody can say it is met. */
export const NOTHING_TO_CHECK = 'Nothing to check against: this story has no tests and no “done when”.';

export function testsLine(t: TestCounts): string {
  if (t.total === 0) return NOTHING_TO_CHECK;
  const parts = [`${t.met} met`, `${t.notMet} not met`, ...(t.cannotTell > 0 ? [`${t.cannotTell} cannot tell`] : [])];
  return `${t.total} ${t.total === 1 ? 'test' : 'tests'}: ${parts.join(', ')}.`;
}

export const OUTCOME_WORD: Readonly<Record<Outcome, Pill>> = {
  met: { tone: 'good', word: 'Met' },
  not_met: { tone: 'bad', word: 'Not met' },
  cannot_tell: { tone: 'warn', word: 'Cannot tell' },
};

export const SEVERITY_WORD: Readonly<Record<SecurityFinding['severity'], Pill>> = {
  critical: { tone: 'bad', word: 'Critical' },
  high: { tone: 'bad', word: 'High' },
  medium: { tone: 'warn', word: 'Medium' },
  low: { tone: 'neutral', word: 'Low' },
};
const BY_SEVERITY: readonly SecurityFinding['severity'][] = ['critical', 'high', 'medium', 'low'];
/** The worst first. */
export const worstFirst = (list: readonly SecurityFinding[]): SecurityFinding[] => [...list].sort((a, b) => BY_SEVERITY.indexOf(a.severity) - BY_SEVERITY.indexOf(b.severity));

/** What was not met first, then what nobody can tell, then what is met. */
const BY_OUTCOME: readonly Outcome[] = ['not_met', 'cannot_tell', 'met'];
export const openFirst = <T extends { verdict: Outcome }>(list: readonly T[]): T[] => [...list].sort((a, b) => BY_OUTCOME.indexOf(a.verdict) - BY_OUTCOME.indexOf(b.verdict));

/** "R1" is a requirement in the BRD; "C2" is the story's own second "done when". */
export function requirementName(id: string, story: LiveStory | undefined): string {
  const n = /^C(\d+)$/.exec(id)?.[1];
  const words = n ? story?.detail.acceptance[Number(n) - 1] : undefined;
  return words ? `Done when ${n}: ${words}` : id;
}

export const hasFindings = (f: CodeFindings | null | undefined): f is CodeFindings => Boolean(f && (f.requirements.length || f.security.length || f.unasked.length || f.summary));

// ------------------------------------------------------------------ deciding on code

/** The server takes this many stories in one go. */
export const MAX_ASK = 20;
export const MIN_CHANGE = 3;
/** Approving what the Testing agent found wrong needs a reason, in the reviewer's own words. */
export const MIN_OVERRULE = 10;

/** Why this decision can not be sent yet, or an empty string. */
export function reviewProblem(verdict: LiveCode['verdict'], approve: boolean, note: string): string {
  const n = note.trim().length;
  if (!approve) return n < MIN_CHANGE ? 'Say what to change. The Coding agent works from your words.' : '';
  return verdict === 'fail' && n < MIN_OVERRULE ? 'The Testing agent found something wrong. Say in a few words why this code is right as it is, or ask for changes.' : '';
}

// ------------------------------------------------------------------ smoke and load tests

export const CHECK_NAME: Readonly<Record<LiveCheck['kind'], string>> = { smoke: 'Smoke test', load: 'Load test' };

/** 0.0125 → "1.3%". A small share that is not zero never shows as 0%. */
export function percent(share: number): string {
  if (share > 0 && share < 0.001) return 'under 0.1%';
  return `${Number((share * 100).toFixed(1))}%`;
}

export const loadLine = (r: LoadCheck['result']): string =>
  `${r.requests} calls from ${r.users} ${r.users === 1 ? 'user' : 'users'} in ${r.seconds} s. 95 of 100 answered within ${Math.round(r.p95)} ms; ${percent(r.errorRate)} failed.`;

export const goalLine = (g: NonNullable<LoadCheck['result']['goal']>): string => `The goal: 95 of 100 within ${g.p95_ms} ms, at most ${percent(g.max_error_rate)} failing.`;

/** One line for a run, the same in the list and to a screen reader. */
export function checkLine(c: LiveCheck): string {
  if (c.kind === 'load') return loadLine(c.result);
  const failed = c.result.steps.filter((s) => !s.passed).length;
  const all = c.result.steps.length;
  if (all === 1 && failed === 0) return 'The one page it opens answered as it should.';
  return failed === 0 ? `All ${all} pages and addresses answered as they should.` : `${failed} of ${all} did not answer as they should.`;
}

// ------------------------------------------------------------------ the release

const newest = (docs: readonly LiveDoc[], kind: LiveDoc['kind']): LiveDoc | undefined => docs.filter((d) => d.kind === kind).sort((a, b) => b.version - a.version)[0];

export interface ReleaseView {
  testPlan: LiveDoc | undefined;
  releasePlan: LiveDoc | undefined;
  /** Test sites in use whose newest smoke test failed. One of them stops the acceptance, on the server too. */
  failedSites: string[];
  /** The newest smoke test that passed since the result came to QA. */
  smoke: LiveCheck | undefined;
  /** What can go back to the build. */
  stories: LiveStory[];
}

/** What the person who accepts the result needs in front of them. */
export function releaseView(r: Pick<LiveRequest, 'documents' | 'checks' | 'stories' | 'checkTargets' | 'waiting'>): ReleaseView {
  const smokes = r.checks.filter((c) => c.kind === 'smoke').sort((a, b) => b.at - a.at);
  const newestOfEach = r.checkTargets.flatMap((site) => smokes.find((c) => c.target === site) ?? []);
  return {
    testPlan: newest(r.documents, 'test_plan'),
    releasePlan: newest(r.documents, 'release_plan'),
    failedSites: newestOfEach.filter((c) => !c.passed).map((c) => c.target),
    smoke: newestOfEach.filter((c) => c.passed && c.at >= r.waiting.since).sort((a, b) => b.at - a.at)[0],
    stories: r.stories.filter((s) => s.status === 'done'),
  };
}
