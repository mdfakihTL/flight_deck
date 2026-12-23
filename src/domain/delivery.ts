import type { ActivityLine, DocKind, GivenAnswer, LifeStep, LiveDoc, LiveQuestion, LiveRequest, LiveStory, MoveTo, RequestCard, Stage, StoryStatus } from '../integrations/deliveryApi';
import { fmtDuration, HOUR, MINUTE } from './time';

/** Live requests as plain functions: where each stands in words, how often to look again, and answers to an agent's questions. */

export const DELIVERY_PATH = '/delivery';
export const DELIVERY_NEW_PATH = `${DELIVERY_PATH}/new`;
export const DELIVERY_CREW_PATH = `${DELIVERY_PATH}/crew`;
export const liveRequestPath = (id: string): string => `${DELIVERY_PATH}/${id}`;

/** Badge tones used here (a subset of the design system's). */
export type LiveTone = 'neutral' | 'accent' | 'good' | 'warn' | 'bad' | 'person';

// ------------------------------------------------------------------ looking again

const FAST_MS = 5_000;
const CALM_MS = 20_000;
const OVER_MS = 60_000;

const isOver = (s: Stage): boolean => s === 'done' || s === 'cancelled';

/** An agent at work is looked at every few seconds; a request waiting for people less often, as Jira can move it too. */
export function lookAgainIn(r: Pick<RequestCard, 'stage' | 'onHold' | 'waiting'>): number {
  if (isOver(r.stage)) return OVER_MS;
  return r.waiting.by === 'agent' && !r.onHold ? FAST_MS : CALM_MS;
}

/** After a failed look: 10 s, 20 s, 40 s, then once a minute. */
export const lookAgainAfterFailure = (failures: number): number => Math.min(FAST_MS * 2 ** Math.max(1, failures), OVER_MS);

// ------------------------------------------------------------------ words

export interface Pill {
  tone: LiveTone;
  word: string;
}

/** In build the server names the agent whose turn it is: the Coding agent writes, the Testing agent checks. */
const checksCode = (r: Pick<RequestCard, 'waiting'>): boolean => /^testing/i.test(r.waiting.who);

/** One word or two for where a request stands, the same everywhere it shows. */
export function pillOf(r: Pick<RequestCard, 'stage' | 'onHold' | 'waiting' | 'yourTurn' | 'toReview'>): Pill {
  if (r.stage === 'done') return { tone: 'good', word: 'Done' };
  if (r.stage === 'cancelled') return { tone: 'neutral', word: 'Cancelled' };
  if (r.onHold) return { tone: 'neutral', word: 'On hold' };
  if (r.yourTurn) return { tone: 'warn', word: 'Your turn' };
  if (r.waiting.by === 'agent') {
    if (r.waiting.stopped) return { tone: 'bad', word: 'Agent stopped' };
    return { tone: 'accent', word: r.stage !== 'build' ? 'Agent at work' : checksCode(r) ? 'Code being checked' : 'Code being written' };
  }
  if (r.stage !== 'build') return { tone: 'person', word: 'Waiting for people' };
  return r.toReview > 0 ? { tone: 'person', word: 'Code to review' } : { tone: 'accent', word: 'Being built' };
}

const reviewLine = (n: number): string => (n === 1 ? 'The code for one story waits for a review.' : `The code for ${n} stories waits for a review.`);

/** The build in words: how many stories are done, what an agent is at, and what waits for a review. */
function buildLine(r: Pick<RequestCard, 'waiting' | 'stories' | 'toReview'>): string {
  const agent = r.waiting.by !== 'agent' ? '' : r.waiting.stopped ? `The ${r.waiting.who} could not finish.` : `The ${r.waiting.who} ${lowerFirst(r.waiting.what)}`;
  return [`${r.stories.done} of ${r.stories.total} stories done.`, agent, r.toReview > 0 ? reviewLine(r.toReview) : ''].filter(Boolean).join(' ');
}

/** What it waits for, in one sentence. */
export function waitingLine(r: Pick<RequestCard, 'stage' | 'onHold' | 'waiting' | 'yourTurn' | 'stories' | 'toReview'>): string {
  if (r.stage === 'done') return r.stories.total > 1 ? `All ${r.stories.total} stories are done.` : 'Finished.';
  if (r.stage === 'cancelled') return 'A person stopped this request.';
  if (r.onHold) return 'On hold. Nothing moves until someone resumes it.';
  if (r.stage === 'build') return buildLine(r);
  if (r.waiting.by === 'agent') return `${r.waiting.who}: ${r.waiting.what}`;
  return r.yourTurn ? r.waiting.what : `Waits for: ${lowerFirst(r.waiting.who)}.`;
}

export const lowerFirst = (s: string): string => (/^[A-Z][a-z ]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

const PATH: readonly Stage[] = ['analyse', 'clarify', 'brd_review', 'interview', 'design', 'design_review', 'plan', 'test_plan', 'release_plan', 'build', 'release', 'done'];
const BEFORE: Readonly<Record<Stage, number>> = {
  analyse: 0.05, clarify: 0.08, brd_review: 0.15, interview: 0.22, design: 0.3, design_review: 0.35, plan: 0.4, test_plan: 0.45, release_plan: 0.48, build: 0.5, release: 0.93, done: 1, cancelled: 0,
};

/** How far along the path, 0 to 1. The build counts by its stories, as it is most of the work; accepting the result comes after them. */
export function progressOf(r: Pick<RequestCard, 'stage' | 'stories'>): number {
  if (r.stage !== 'build' || r.stories.total === 0) return BEFORE[r.stage];
  return BEFORE.build + (r.stories.done / r.stories.total) * 0.4;
}

/** What the bar in a list stands for: "step 10 of 12, Build". */
export const stepLine = (r: Pick<RequestCard, 'stage' | 'stageLabel'>): string => (r.stage === 'cancelled' ? r.stageLabel : `step ${PATH.indexOf(r.stage) + 1} of ${PATH.length}, ${r.stageLabel}`);

/** Time spent, short. Under a minute in seconds, as agent stages often are. */
export function spent(ms: number): string {
  return ms < MINUTE ? `${Math.max(0, Math.round(ms / 1000))} s` : fmtDuration(ms);
}

export interface Groups {
  yours: RequestCard[];
  moving: RequestCard[];
  over: RequestCard[];
}

/** Yours first, then what is moving, then what is finished; newest first within each. */
export function groupRequests(list: readonly RequestCard[]): Groups {
  const newest = [...list].sort((a, b) => b.updatedAt - a.updatedAt);
  return {
    yours: newest.filter((r) => r.yourTurn),
    moving: newest.filter((r) => !r.yourTurn && !isOver(r.stage)),
    over: newest.filter((r) => isOver(r.stage)),
  };
}

export function matches(r: Pick<RequestCard, 'id' | 'title' | 'askedBy' | 'jira'>, query: string): boolean {
  const q = query.trim().toLowerCase();
  return !q || [r.id, r.title, r.askedBy, r.jira?.key ?? ''].some((t) => t.toLowerCase().includes(q));
}

// ------------------------------------------------------------------ lifecycle

/** What a step says under its name: how long it took, or since when it waits. */
export function stepNote(s: LifeStep): string {
  if (s.state === 'skipped') return 'Not needed';
  if (s.state === 'next') return '';
  if (s.state === 'done' && s.entered === null) return '';
  const again = s.visits > 1 ? ` · ${s.visits} times` : '';
  return s.stage === 'done' ? 'Finished' : `${spent(s.ms)}${s.state === 'now' ? ' so far' : ''}${again}`;
}

/** Time agents took and time spent waiting for people, over the whole request. */
export function whereTimeWent(steps: readonly LifeStep[]): { agents: number; people: number; build: number } {
  const sum = (stages: readonly Stage[]): number => steps.filter((s) => stages.includes(s.stage)).reduce((n, s) => n + s.ms, 0);
  return { agents: sum(['analyse', 'design', 'plan', 'test_plan', 'release_plan']), people: sum(['clarify', 'brd_review', 'interview', 'design_review', 'release']), build: sum(['build']) };
}

// ------------------------------------------------------------------ activity

export type ActivityFilter = 'all' | 'people' | 'agents' | 'jira';

export const activityMatches = (a: Pick<ActivityLine, 'by' | 'via'>, f: ActivityFilter): boolean =>
  f === 'all' || (f === 'people' && a.by === 'person') || (f === 'agents' && a.by === 'agent') || (f === 'jira' && a.via === 'jira');

/** The lines under an entry: what was answered, asked or decided. */
export function activityDetail(a: Pick<ActivityLine, 'data'>): string[] {
  for (const key of ['answers', 'questions', 'decisions'] as const) {
    const v = a.data?.[key];
    if (Array.isArray(v)) return v.filter((x): x is string => typeof x === 'string');
  }
  return [];
}

/** Entries of one India-time day together, newest first. */
export function byDay<T extends { at: number }>(lines: readonly T[], dayOf: (ms: number) => string): { day: string; lines: T[] }[] {
  return [...lines].sort((a, b) => b.at - a.at).reduce<{ day: string; lines: T[] }[]>((days, line) => {
    const day = dayOf(line.at);
    const last = days[days.length - 1];
    return last?.day === day ? [...days.slice(0, -1), { day, lines: [...last.lines, line] }] : [...days, { day, lines: [line] }];
  }, []);
}

// ------------------------------------------------------------------ documents

export const DOC_INFO: Readonly<Record<DocKind, { label: string; plain: string }>> = {
  brd: { label: 'BRD', plain: 'What is needed and why, with acceptance criteria' },
  mockup: { label: 'Mockup', plain: 'How the new screens could look' },
  architecture: { label: 'Architecture', plain: 'How it will be built, with diagrams and standards' },
  test_plan: { label: 'Test plan', plain: 'What gets tested, written before any code, and how to accept the result' },
  release_plan: { label: 'Release plan', plain: 'The steps to put it live, and how to go back' },
};

/** The two plans go on without an approval of their own: people read them, and accept the result with them at the end. */
const NOT_APPROVED_ALONE: readonly DocKind[] = ['mockup', 'test_plan', 'release_plan'];

/** What a document's badge says. Only the BRD and the architecture ever wait for an approval. */
export function docPill(d: Pick<LiveDoc, 'kind' | 'status' | 'version'>): Pill {
  if (d.kind === 'release_plan' && d.status === 'approved') return { tone: 'good', word: 'Accepted' };
  if (d.status === 'superseded' || !NOT_APPROVED_ALONE.includes(d.kind)) return DOC_STATUS[d.status];
  return { tone: 'neutral', word: `Version ${d.version}` };
}

const some = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
const listed = (parts: readonly string[]): string => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);

/** What is in a test plan or a release plan, in numbers. Nothing for the others, or when the plan does not say. */
export function planLine(d: Pick<LiveDoc, 'kind' | 'meta'>): string {
  const m = d.meta;
  if (d.kind === 'test_plan') {
    const parts = [
      ...(m.hiddenTests === undefined ? [] : [some(m.hiddenTests, 'hidden test', 'hidden tests')]), ...(m.smoke ? [some(m.smoke.length, 'smoke check', 'smoke checks')] : []),
      ...(m.load ? [`a load test with ${some(m.load.users, 'user', 'users')} for ${m.load.seconds} seconds`] : []), ...(m.uat ? [some(m.uat.length, 'step to accept it', 'steps to accept it')] : []),
    ];
    const open = m.not_testable?.length ?? 0;
    return parts.length ? `${listed(parts)}.${open > 0 ? ` ${some(open, 'thing is', 'things are')} not covered.` : ''}` : '';
  }
  if (d.kind !== 'release_plan' || m.steps === undefined) return '';
  return `${some(m.steps, 'step', 'steps')}, ${m.awsChanges ? `with ${some(m.awsChanges, 'change', 'changes')} in AWS` : 'with nothing to change in AWS'}. People carry it out.`;
}

export const DOC_STATUS: Readonly<Record<LiveDoc['status'], Pill>> = {
  draft: { tone: 'person', word: 'Waits for approval' },
  approved: { tone: 'good', word: 'Approved' },
  changes_requested: { tone: 'warn', word: 'Changes asked' },
  superseded: { tone: 'neutral', word: 'Older version' },
};

/** Each kind of document, newest version first. Kinds with none are left out. */
export function docsByKind(docs: readonly LiveDoc[]): { kind: DocKind; versions: LiveDoc[] }[] {
  return (Object.keys(DOC_INFO) as DocKind[])
    .map((kind) => ({ kind, versions: docs.filter((d) => d.kind === kind).sort((a, b) => b.version - a.version) }))
    .filter((k) => k.versions.length > 0);
}

/** The document a review is about: the newest BRD or architecture, whichever the request waits on. */
export function docToDecide(r: Pick<LiveRequest, 'stage' | 'documents'>): LiveDoc | undefined {
  const kind = r.stage === 'brd_review' ? 'brd' : r.stage === 'design_review' ? 'architecture' : undefined;
  return docsByKind(r.documents).find((k) => k.kind === kind)?.versions[0];
}

// ------------------------------------------------------------------ stories

export const STORY_WORD: Readonly<Record<StoryStatus, Pill>> = {
  todo: { tone: 'neutral', word: 'To do' },
  doing: { tone: 'accent', word: 'In progress' },
  done: { tone: 'good', word: 'Done' },
  removed: { tone: 'neutral', word: 'Removed' },
};
/** Where the page says what the request waits for now. */
export const NOW_ANCHOR = 'live-now';
/** Where a story sits on its request's page, to jump to. */
export const storyAnchor = (ref: string): string => `story-${ref}`;
export const MOVES: readonly MoveTo[] = ['todo', 'doing', 'done'];

/** Stories this one waits for that are not done yet. */
export function blockedBy(story: LiveStory, all: readonly LiveStory[]): string[] {
  return story.detail.dependsOn.filter((ref) => all.some((s) => s.ref === ref && s.status !== 'done' && s.status !== 'removed'));
}

// ------------------------------------------------------------------ answering an agent

export interface Picked {
  selected: string[];
  other: string;
}
export type Picks = Readonly<Record<string, Picked>>;
const NONE: Picked = { selected: [], other: '' };

export const openQuestionsOf = (qs: readonly LiveQuestion[]): LiveQuestion[] => qs.filter((q) => q.answeredAt === null).sort((a, b) => a.round - b.round || a.seq - b.seq);

/** The agent's recommendation picked for each question; nothing where it has none. */
export function defaultPicks(qs: readonly LiveQuestion[]): Picks {
  return Object.fromEntries(qs.map((q) => {
    const rec = q.options.filter((o) => o.recommended).map((o) => o.label);
    return [q.id, { selected: q.multi ? rec : rec.slice(0, 1), other: '' }];
  }));
}

/**
 * Whether the person's own words go next to a pick, or are an answer in place of it. Where the agent recommends an
 * option, other words are another answer. Where it only asks "this or that", words say more about the pick.
 */
export const wordsAdd = (q: Pick<LiveQuestion, 'multi' | 'options'>): boolean => q.multi || (q.options.length > 0 && !q.options.some((o) => o.recommended));

/** One option a question, or several where the agent allows it. It replaces the person's own words, unless those go next to a pick. */
export function togglePick(picks: Picks, id: string, label: string, multi: boolean, keepWords = multi): Picks {
  const cur = picks[id] ?? NONE;
  const has = cur.selected.includes(label);
  // A pick that stays when words are typed can be taken back by pressing it again.
  const selected = has && keepWords ? cur.selected.filter((l) => l !== label) : multi ? [...cur.selected, label] : [label];
  return { ...picks, [id]: { selected, other: keepWords ? cur.other : '' } };
}

/** The person's own words. They replace the picked option, unless they go next to it. */
export function setOther(picks: Picks, id: string, text: string, keepPick: boolean): Picks {
  const cur = picks[id] ?? NONE;
  return { ...picks, [id]: { selected: keepPick || !text.trim() ? cur.selected : [], other: text } };
}

/** The answers to send, and the questions still without one. */
export function answersFrom(qs: readonly LiveQuestion[], picks: Picks): { answers: GivenAnswer[]; missing: LiveQuestion[] } {
  const given = qs.map((q) => ({ q, p: picks[q.id] ?? NONE }));
  const has = (q: LiveQuestion, p: Picked): boolean => p.selected.length > 0 || (!q.mustPick && p.other.trim().length > 0);
  return {
    answers: given.filter(({ q, p }) => has(q, p)).map(({ q, p }) => ({ questionId: q.id, selected: p.selected, other: p.other.trim() })),
    missing: given.filter(({ q, p }) => !has(q, p)).map(({ q }) => q),
  };
}

// ------------------------------------------------------------------ the Jira link

/** Jira not heard from for this long means something is wrong, even with no error to show. */
export const JIRA_QUIET_MS = HOUR;

export function jiraHealth(state: { lastOkAt: number | null; lastError: string | null; lastErrorAt: number | null } | null, now: number): Pill {
  if (!state || state.lastOkAt === null) return state?.lastError ? { tone: 'bad', word: 'Not in step' } : { tone: 'neutral', word: 'Not synced yet' };
  if (state.lastError && (state.lastErrorAt ?? 0) > state.lastOkAt) return { tone: 'bad', word: 'Not in step' };
  return now - state.lastOkAt > JIRA_QUIET_MS ? { tone: 'warn', word: 'Quiet for a while' } : { tone: 'good', word: 'In step' };
}
