import { describe, expect, it } from 'vitest';
import type { LiveCheck, LiveCode, LiveDoc, LiveStory } from '../integrations/deliveryApi';
import { askable, askableTogether, checkLine, codePill, goalLine, isUnderWay, NOT_RUN, NOTHING_TO_CHECK, openFirst, percent, releaseView, requirementName, reviewProblem, testsLine, verdictOf, versionsOf, worstFirst } from './deliveryCode';

const code = (over: Partial<LiveCode> = {}): LiveCode => ({
  ref: 'S1', version: 1, status: 'checked', autoRound: 0, summary: '', verdict: 'pass', tests: null, askedBy: 'Dev', decidedBy: null, decidedVia: null, decidedAt: null, note: null, pullUrl: null, createdAt: 0, checkedAt: 0,
  inside: null, canDecide: false, canTakeBack: false, ...over,
});
const story = (ref: string, status: LiveStory['status'] = 'todo', acceptance: string[] = []): LiveStory => ({
  ref, title: ref, status, origin: 'flightdeck', updatedAt: 0, jira: null, detail: { description: '', project: '', size: '', requirements: [], acceptance, tests: [], dependsOn: [] },
});
const smoke = (id: string, passed: boolean, at: number, target = 'https://test.example'): LiveCheck => ({
  id, kind: 'smoke', target, passed, runBy: 'Q', at, result: { steps: [{ name: 'Opens', path: '/', passed: true, status: 200, ms: 9, problem: null }, { name: 'Answers', path: '/api', passed, status: 200, ms: 9, problem: null }] },
});

const release = (since = 0): Parameters<typeof releaseView>[0] => ({
  documents: [], checks: [], stories: [], checkTargets: [], waiting: { by: 'people', who: '', what: '', since, working: false, problem: null, stopped: false },
});

describe('the code for a story', () => {
  it('puts the newest version first', () => {
    expect(versionsOf([code(), code({ version: 3 }), code({ ref: 'S2', version: 9 }), code({ version: 2 })], 'S1').map((c) => c.version)).toEqual([3, 2, 1]);
  });

  it('can be asked for on open stories no agent is at work on', () => {
    const stories = [story('S1'), story('S2', 'doing'), story('S3', 'done'), story('S4', 'removed'), story('S5'), story('S6', 'doing')];
    const all = [code({ ref: 'S1', status: 'written' }), code({ ref: 'S2', status: 'checked' }), code({ ref: 'S2', version: 2, status: 'stopped' }), code({ ref: 'S6', status: 'approved' })];
    expect(askable(stories, all).map((s) => s.ref)).toEqual(['S2', 'S5', 'S6']);
    expect(askableTogether(stories, all).map((s) => s.ref), 'approved code is not written over in one go').toEqual(['S2', 'S5']);
    expect([isUnderWay(undefined), isUnderWay(code()), isUnderWay(code({ status: 'approved' }))]).toEqual([false, true, false]);
  });

  it('says where it stands, and when it waits for this person', () => {
    expect((['asked', 'written', 'checked', 'approved', 'changes_requested', 'stopped'] as const).map((status) => codePill({ status, canDecide: false }).word))
      .toEqual(['Being written', 'Being checked', 'Waits for review', 'Code approved', 'Changes asked', 'Stopped']);
    expect(codePill({ status: 'checked', canDecide: true }).word).toBe('Waits for your review');
  });

  it('says what the Testing agent found, and that nothing was run', () => {
    expect(verdictOf({ verdict: null, tests: null })).toBeNull();
    expect((['pass', 'fail', 'unsure'] as const).map((verdict) => verdictOf({ verdict, tests: null })?.word)).toEqual([expect.stringMatching(/nothing wrong/), expect.stringMatching(/something wrong/), expect.stringMatching(/could not tell/)]);
    expect(NOT_RUN).toBe('The code was read, not run.');
    expect(testsLine({ met: 3, notMet: 1, cannotTell: 0, total: 4 })).toBe('4 tests: 3 met, 1 not met.');
    expect(testsLine({ met: 0, notMet: 0, cannotTell: 1, total: 1 })).toBe('1 test: 0 met, 0 not met, 1 cannot tell.');
  });

  it('says when there was nothing to check against, never "0 of 0 met"', () => {
    const none = { met: 0, notMet: 0, cannotTell: 0, total: 0 };
    expect(testsLine(none)).toBe(NOTHING_TO_CHECK);
    expect(verdictOf({ verdict: 'unsure', tests: none })?.word).toMatch(/nothing to check it against/);
  });

  it('puts what needs a look first', () => {
    const f = (severity: 'critical' | 'high' | 'low') => ({ severity, file: '', quote: '', problem: '', fix: '' });
    expect(worstFirst([f('low'), f('critical'), f('high')]).map((x) => x.severity)).toEqual(['critical', 'high', 'low']);
    expect(openFirst([{ verdict: 'met' }, { verdict: 'cannot_tell' }, { verdict: 'not_met' }] as const).map((x) => x.verdict)).toEqual(['not_met', 'cannot_tell', 'met']);
  });

  it('names a criterion by its words, and a requirement by its number', () => {
    const s = story('S1', 'todo', ['Given a', 'Given b']);
    expect([requirementName('C2', s), requirementName('C9', s), requirementName('R1', s), requirementName('C1', undefined)]).toEqual(['Done when 2: Given b', 'C9', 'R1', 'C1']);
  });

  it('asks for a reason before changes, and before approving what was found wrong', () => {
    expect(reviewProblem('pass', true, '')).toBe('');
    expect(reviewProblem('pass', false, ' x ')).toMatch(/what to change/);
    expect(reviewProblem('fail', true, 'fine')).toMatch(/found something wrong/);
    expect(reviewProblem('fail', true, 'It is stopped by the unique index.')).toBe('');
    expect(reviewProblem('unsure', true, '')).toBe('');
  });
});

describe('tests of the test site', () => {
  it('reads like a sentence', () => {
    expect(checkLine(smoke('1', true, 0))).toBe('All 2 pages and addresses answered as they should.');
    const one = smoke('1', true, 0);
    if (one.kind === 'smoke') expect(checkLine({ ...one, result: { ...one.result, steps: one.result.steps.slice(0, 1) } })).toBe('The one page it opens answered as it should.');
    expect(checkLine(smoke('1', false, 0))).toBe('1 of 2 did not answer as they should.');
    const load: LiveCheck = { id: '3', kind: 'load', target: '', passed: true, runBy: null, at: 0, result: { requests: 400, failed: 5, errorRate: 0.0125, p50: 1, p95: 640.4, max: 2, perSecond: 20, users: 10, seconds: 20, goal: null, problems: [] } };
    expect(checkLine(load)).toBe('400 calls from 10 users in 20 s. 95 of 100 answered within 640 ms; 1.3% failed.');
    expect(goalLine({ p95_ms: 800, max_error_rate: 0.01 })).toBe('The goal: 95 of 100 within 800 ms, at most 1% failing.');
    expect([percent(0), percent(0.0004), percent(1)]).toEqual(['0%', 'under 0.1%', '100%']);
  });
});

describe('the release', () => {
  it('puts the newest plans, the last smoke test and the stories in front of the person who accepts', () => {
    const doc = (kind: LiveDoc['kind'], version: number): LiveDoc => ({ kind, version, title: '', format: 'markdown', status: 'draft', decidedBy: null, decidedVia: null, decidedAt: null, note: null, createdAt: 0, meta: {} });
    const v = releaseView({ ...release(), documents: [doc('test_plan', 1), doc('test_plan', 2), doc('release_plan', 1)], stories: [story('S1', 'done'), story('S2', 'removed')] });
    expect([v.testPlan?.version, v.releasePlan?.version, v.stories.map((s) => s.ref)]).toEqual([2, 1, ['S1']]);
    expect(releaseView(release())).toEqual({ testPlan: undefined, releasePlan: undefined, failedSites: [], smoke: undefined, stories: [] });
  });

  it('looks at the newest smoke test of every test site that is still in use, like the server does', () => {
    const [test, uat, gone] = ['https://test.example', 'https://uat.example', 'https://gone.example'];
    const checks = [smoke('a', false, 1), smoke('b', true, 3), smoke('c', false, 2, uat), smoke('d', false, 9, gone)];
    expect(releaseView({ ...release(), checks, checkTargets: [test, uat] })).toMatchObject({ failedSites: [uat], smoke: { id: 'b' } });
    expect(releaseView({ ...release(), checks, checkTargets: [test] }).failedSites).toEqual([]);
    expect(releaseView({ ...release(4), checks, checkTargets: [test] }).smoke, 'from before it came to QA').toBeUndefined();
    expect(releaseView({ ...release(), checks }).failedSites, 'no test site is set up any more').toEqual([]);
  });
});
