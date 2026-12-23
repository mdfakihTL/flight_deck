import { describe, expect, it } from 'vitest';
import type { LifeStep, LiveQuestion, LiveStory, RequestCard, Stage } from '../integrations/deliveryApi';
import {
  activityDetail, activityMatches, answersFrom, blockedBy, byDay, defaultPicks, docPill, docsByKind, docToDecide, groupRequests, jiraHealth, lookAgainAfterFailure, lookAgainIn, matches, openQuestionsOf, pillOf, planLine, progressOf,
  setOther, spent, stepLine, stepNote, togglePick, waitingLine, whereTimeWent, wordsAdd,
} from './delivery';

const card = (over: Partial<RequestCard> = {}): RequestCard => ({
  id: 'REQ-1001', title: 'Event reminders', askedBy: 'Asha', mine: false, origin: 'flightdeck', stage: 'brd_review', stageLabel: 'Approve the BRD', onHold: false, yourTurn: false,
  waiting: { by: 'people', who: 'A product owner, not the person who asked', what: 'A product owner reads the BRD.', since: 0, working: false, problem: null, stopped: false },
  stories: { done: 0, total: 0 }, toReview: 0, duplicateOf: null, jira: null, createdAt: 0, updatedAt: 0, ...over,
});
const agent = (over: Partial<RequestCard['waiting']> = {}): RequestCard['waiting'] => ({ by: 'agent', who: 'POA', what: 'Reading the request.', since: 0, working: true, problem: null, stopped: false, ...over });

describe('where a request stands', () => {
  it.each<[string, Partial<RequestCard>, string]>([
    ['done', { stage: 'done' }, 'Done'],
    ['cancelled', { stage: 'cancelled' }, 'Cancelled'],
    ['on hold, whoever’s turn it was', { onHold: true, yourTurn: true }, 'On hold'],
    ['your turn', { yourTurn: true }, 'Your turn'],
    ['an agent at work', { stage: 'analyse', waiting: agent() }, 'Agent at work'],
    ['an agent trying again', { stage: 'analyse', waiting: agent({ problem: 'HTTP 504' }) }, 'Agent at work'],
    ['an agent about to try again', { stage: 'analyse', waiting: agent({ working: false, problem: 'HTTP 504' }) }, 'Agent at work'],
    ['an agent that gave up', { stage: 'analyse', waiting: agent({ working: false, problem: 'HTTP 504', stopped: true }) }, 'Agent stopped'],
    ['in build', { stage: 'build' }, 'Being built'],
    ['code being written', { stage: 'build', waiting: agent({ who: 'Coding agent', what: 'Writes the code for S1.' }) }, 'Code being written'],
    ['code being checked', { stage: 'build', waiting: agent({ who: 'Testing agent', what: 'Checks the code for S1.' }) }, 'Code being checked'],
    ['the Coding agent gave up', { stage: 'build', waiting: agent({ who: 'Coding agent', working: false, stopped: true, problem: 'HTTP 504' }) }, 'Agent stopped'],
    ['code that waits for a review', { stage: 'build', toReview: 2 }, 'Code to review'],
    ['a result to accept', { stage: 'release' }, 'Waiting for people'],
    ['someone else', {}, 'Waiting for people'],
  ])('%s', (_name, over, word) => {
    expect(pillOf(card(over)).word).toBe(word);
  });

  it('says what it waits for in one sentence', () => {
    expect(waitingLine(card())).toBe('Waits for: a product owner, not the person who asked.');
    expect(waitingLine(card({ yourTurn: true }))).toBe('A product owner reads the BRD.');
    expect(waitingLine(card({ stage: 'analyse', waiting: agent() }))).toBe('POA: Reading the request.');
    expect(waitingLine(card({ stage: 'build', stories: { done: 1, total: 3 } }))).toBe('1 of 3 stories done.');
    expect(waitingLine(card({ stage: 'done', stories: { done: 3, total: 3 } }))).toBe('All 3 stories are done.');
    expect(waitingLine(card({ onHold: true }))).toMatch(/On hold/);
  });

  it('says in build what an agent is at, and what waits for a review', () => {
    const build = (over: Partial<RequestCard>) => waitingLine(card({ stage: 'build', stories: { done: 1, total: 3 }, ...over }));
    expect(build({ waiting: agent({ who: 'Coding agent', what: 'Writes the code for S1.' }) })).toBe('1 of 3 stories done. The Coding agent writes the code for S1.');
    expect(build({ waiting: agent({ who: 'Testing agent', what: 'Checks the code for S1.' }), toReview: 1 })).toBe('1 of 3 stories done. The Testing agent checks the code for S1. The code for one story waits for a review.');
    expect(build({ waiting: agent({ who: 'Coding agent', stopped: true }) })).toBe('1 of 3 stories done. The Coding agent could not finish.');
    expect(build({ toReview: 2 })).toBe('1 of 3 stories done. The code for 2 stories waits for a review.');
  });

  it('counts twelve steps, start to finish', () => {
    expect(stepLine({ stage: 'analyse', stageLabel: 'Read the request' })).toBe('step 1 of 12, Read the request');
    expect(stepLine({ stage: 'build', stageLabel: 'Build' })).toBe('step 10 of 12, Build');
    expect(stepLine({ stage: 'done', stageLabel: 'Done' })).toBe('step 12 of 12, Done');
    expect(stepLine({ stage: 'cancelled', stageLabel: 'Cancelled' })).toBe('Cancelled');
  });

  it('moves forward through the stages, and through the build by its stories', () => {
    const at = (stage: Stage, stories = { done: 0, total: 0 }) => progressOf({ stage, stories });
    const path = [at('analyse'), at('clarify'), at('brd_review'), at('interview'), at('design'), at('design_review'), at('plan'), at('test_plan'), at('release_plan'), at('build', { done: 0, total: 4 }), at('build', { done: 3, total: 4 }), at('build', { done: 4, total: 4 }), at('release'), at('done')];
    expect([...path].sort((a, b) => a - b)).toEqual(path);
    expect(at('build', { done: 4, total: 4 })).toBeLessThan(at('done'));
  });

  it('looks often while an agent works, and rarely once it is over', () => {
    expect(lookAgainIn(card({ stage: 'analyse', waiting: agent() }))).toBeLessThan(lookAgainIn(card()));
    expect(lookAgainIn(card())).toBeLessThan(lookAgainIn(card({ stage: 'done' })));
    expect(lookAgainIn(card({ stage: 'analyse', waiting: agent(), onHold: true }))).toBe(lookAgainIn(card()));
    expect([1, 2, 3, 9].map(lookAgainAfterFailure)).toEqual([10_000, 20_000, 40_000, 60_000]);
  });

  it('puts yours first, then what is moving, then what is over, newest first', () => {
    const g = groupRequests([card({ id: 'a', updatedAt: 1 }), card({ id: 'b', updatedAt: 5 }), card({ id: 'c', yourTurn: true }), card({ id: 'd', stage: 'done' })]);
    expect([g.yours, g.moving, g.over].map((l) => l.map((r) => r.id))).toEqual([['c'], ['b', 'a'], ['d']]);
  });

  it('finds by name, person, number or Jira key', () => {
    const r = card({ jira: { key: 'FDT-12', url: 'https://jira.example/browse/FDT-12' } });
    for (const q of ['reminders', 'asha', '1001', 'fdt-12', '  ']) expect(matches(r, q), q).toBe(true);
    expect(matches(r, 'payroll')).toBe(false);
  });
});

const step = (over: Partial<LifeStep>): LifeStep => ({ stage: 'analyse', label: 'Read', plain: '', who: 'POA', state: 'done', entered: 0, left: 1, ms: 54_000, visits: 1, finishedBy: 'POA', ...over });

describe('the lifecycle', () => {
  it('says how long each step took, and how often it was visited', () => {
    expect(spent(54_000)).toBe('54 s');
    expect(spent(3 * 60_000)).toBe('3 min');
    expect(stepNote(step({}))).toBe('54 s');
    expect(stepNote(step({ state: 'now', visits: 2 }))).toBe('54 s so far · 2 times');
    expect(stepNote(step({ state: 'skipped' }))).toBe('Not needed');
    expect(stepNote(step({ state: 'next' }))).toBe('');
    expect(stepNote(step({ stage: 'done' }))).toBe('Finished');
  });

  it('splits the time between agents, people and the build', () => {
    expect(whereTimeWent([step({ ms: 10 }), step({ stage: 'brd_review', ms: 20 }), step({ stage: 'plan', ms: 5 }), step({ stage: 'build', ms: 7 })])).toEqual({ agents: 15, people: 20, build: 7 });
    expect(whereTimeWent([step({ stage: 'test_plan', ms: 3 }), step({ stage: 'release_plan', ms: 4 }), step({ stage: 'release', ms: 9 })])).toEqual({ agents: 7, people: 9, build: 0 });
  });
});

describe('the activity', () => {
  it('filters by who, and by what came from Jira', () => {
    const person = { by: 'person', via: 'jira' } as const;
    expect([activityMatches(person, 'all'), activityMatches(person, 'people'), activityMatches(person, 'jira'), activityMatches(person, 'agents')]).toEqual([true, true, true, false]);
  });

  it('opens up what was answered or asked, and ignores anything else in the data', () => {
    expect(activityDetail({ data: { answers: ['a → b', 7] } })).toEqual(['a → b']);
    expect(activityDetail({ data: { version: 1 } })).toEqual([]);
    expect(activityDetail({ data: null })).toEqual([]);
  });

  it('groups by day, newest first', () => {
    const days = byDay([{ at: 1 }, { at: 12 }, { at: 11 }], (ms) => (ms > 10 ? 'late' : 'early'));
    expect(days).toEqual([{ day: 'late', lines: [{ at: 12 }, { at: 11 }] }, { day: 'early', lines: [{ at: 1 }] }]);
  });
});

describe('documents and stories', () => {
  const doc = (kind: 'brd' | 'mockup' | 'architecture', version: number) => ({ kind, version, title: '', format: 'markdown', status: 'draft', decidedBy: null, decidedVia: null, decidedAt: null, note: null, createdAt: 0, meta: {} }) as const;
  const docs = [doc('architecture', 1), doc('brd', 1), doc('brd', 2)];

  it('shows the newest version first and leaves out kinds with none', () => {
    expect(docsByKind(docs).map((k) => [k.kind, k.versions.map((v) => v.version)])).toEqual([['brd', [2, 1]], ['architecture', [1]]]);
  });

  it('asks for a decision on the newest version of the document it waits on', () => {
    expect(docToDecide({ stage: 'brd_review', documents: docs })).toMatchObject({ kind: 'brd', version: 2 });
    expect(docToDecide({ stage: 'design_review', documents: docs })).toMatchObject({ kind: 'architecture' });
    expect(docToDecide({ stage: 'build', documents: docs })).toBeUndefined();
  });

  it('never says that a plan waits for an approval of its own', () => {
    expect(docPill({ kind: 'brd', status: 'draft', version: 1 }).word).toBe('Waits for approval');
    expect(docPill({ kind: 'test_plan', status: 'draft', version: 2 }).word).toBe('Version 2');
    expect(docPill({ kind: 'release_plan', status: 'draft', version: 1 }).word).toBe('Version 1');
    expect(docPill({ kind: 'release_plan', status: 'approved', version: 1 }).word).toBe('Accepted');
    expect(docPill({ kind: 'test_plan', status: 'superseded', version: 1 }).word).toBe('Older version');
  });

  it('says what is in a plan, in numbers', () => {
    const test = { hiddenTests: 8, smoke: [{}, {}], load: { users: 10, seconds: 20 }, uat: ['a'], not_testable: ['b'] };
    expect(planLine({ kind: 'test_plan', meta: test })).toBe('8 hidden tests, 2 smoke checks, a load test with 10 users for 20 seconds and 1 step to accept it. 1 thing is not covered.');
    expect(planLine({ kind: 'test_plan', meta: {} })).toBe('');
    expect(planLine({ kind: 'release_plan', meta: { steps: 5, awsChanges: 1 } })).toBe('5 steps, with 1 change in AWS. People carry it out.');
    expect(planLine({ kind: 'release_plan', meta: { steps: 5, awsChanges: 0 } })).toMatch(/nothing to change in AWS/);
    expect(planLine({ kind: 'brd', meta: {} })).toBe('');
  });

  it('says which unfinished stories one waits for', () => {
    const s = (ref: string, status: LiveStory['status'], dependsOn: string[] = []): LiveStory => ({ ref, title: ref, status, origin: 'flightdeck', updatedAt: 0, jira: null, detail: { description: '', project: '', size: '', requirements: [], acceptance: [], tests: [], dependsOn } });
    const last = s('S4', 'todo', ['S1', 'S2', 'S3', 'S9']);
    expect(blockedBy(last, [s('S1', 'done'), s('S2', 'doing'), s('S3', 'removed'), last])).toEqual(['S2']);
  });
});

const q = (id: string, over: Partial<LiveQuestion> = {}): LiveQuestion => ({
  id, stage: 'interview', kind: 'question', round: 1, roundTitle: '', seq: 1, question: `${id}?`, why: null, multi: false, mustPick: false, answer: null, answeredBy: null, answeredVia: null, answeredAt: null,
  options: [{ label: 'A', description: '', recommended: true }, { label: 'B', description: '', recommended: false }], ...over,
});

describe('answering an agent', () => {
  it('starts from the recommendation, and from nothing where there is none', () => {
    expect(defaultPicks([q('1'), q('2', { options: [] })])).toEqual({ 1: { selected: ['A'], other: '' }, 2: { selected: [], other: '' } });
  });

  it('keeps one answer on a single choice, and adds up on a multiple one', () => {
    const one = togglePick(setOther(defaultPicks([q('1')]), '1', 'My own', false), '1', 'B', false);
    expect(one['1']).toEqual({ selected: ['B'], other: '' });
    expect(setOther(one, '1', 'My own', false)['1']).toEqual({ selected: [], other: 'My own' });
    const many = togglePick(defaultPicks([q('1', { multi: true })]), '1', 'B', true);
    expect(many['1']?.selected).toEqual(['A', 'B']);
    expect(togglePick(many, '1', 'A', true)['1']?.selected).toEqual(['B']);
  });

  it('keeps words next to a pick where the agent recommends nothing, so "not enough" can say what is missing', () => {
    const plain = q('1', { options: [{ label: 'Yes', description: '', recommended: false }, { label: 'No', description: '', recommended: false }] });
    expect([wordsAdd(plain), wordsAdd(q('2')), wordsAdd(q('3', { multi: true })), wordsAdd(q('4', { options: [] }))]).toEqual([true, false, true, false]);
    const both = setOther(togglePick(defaultPicks([plain]), '1', 'No', false, true), '1', 'SMS is missing', true);
    expect(both['1']).toEqual({ selected: ['No'], other: 'SMS is missing' });
    expect(togglePick(both, '1', 'Yes', false, true)['1']).toEqual({ selected: ['Yes'], other: 'SMS is missing' });
    expect(togglePick(both, '1', 'No', false, true)['1']).toEqual({ selected: [], other: 'SMS is missing' });
  });

  it('sends what was answered and names what was not', () => {
    const { answers, missing } = answersFrom([q('1'), q('2'), q('3')], { 1: { selected: ['A'], other: '' }, 2: { selected: [], other: '  yes ' } });
    expect(answers).toEqual([{ questionId: '1', selected: ['A'], other: '' }, { questionId: '2', selected: [], other: 'yes' }]);
    expect(missing.map((m) => m.id)).toEqual(['3']);
  });

  it('does not take words for a pick where the answer decides whether the request goes on', () => {
    const words = { 1: { selected: [], other: 'yes, the same' } };
    expect(answersFrom([q('1', { mustPick: true })], words).missing.map((m) => m.id)).toEqual(['1']);
    expect(answersFrom([q('1', { mustPick: true })], { 1: { selected: ['A'], other: 'x' } }).answers).toEqual([{ questionId: '1', selected: ['A'], other: 'x' }]);
  });

  it('shows open questions only, in the order they were asked', () => {
    expect(openQuestionsOf([q('3', { round: 2 }), q('2', { seq: 2 }), q('1'), q('0', { answeredAt: 5 })]).map((x) => x.id)).toEqual(['1', '2', '3']);
  });
});

describe('the Jira link', () => {
  const at = (over: object) => jiraHealth({ lastOkAt: 1_000, lastError: null, lastErrorAt: null, ...over }, 2_000).word;
  it('says in step only when the last look worked and was recent', () => {
    expect(at({})).toBe('In step');
    expect(at({ lastError: 'HTTP 401', lastErrorAt: 1_500 })).toBe('Not in step');
    expect(at({ lastError: 'HTTP 401', lastErrorAt: 500 })).toBe('In step');
    expect(jiraHealth({ lastOkAt: 0, lastError: null, lastErrorAt: null }, 3 * 3_600_000).word).toBe('Quiet for a while');
    expect(jiraHealth(null, 0).word).toBe('Not synced yet');
    expect(jiraHealth({ lastOkAt: null, lastError: 'x', lastErrorAt: 1 }, 2).word).toBe('Not in step');
  });
});
