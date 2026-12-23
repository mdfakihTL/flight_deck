/** A live request the way FlightDeck's server sends it (ISO times), for the tests. */

const AT = '2026-12-23T04:00:00.000Z';
const LATER = '2026-12-23T04:01:00.000Z';

const STEPS = ['analyse', 'clarify', 'brd_review', 'interview', 'design', 'design_review', 'plan', 'test_plan', 'release_plan', 'build', 'release', 'done'] as const;
const LABELS = ['Read the request', 'Answer questions', 'Approve the BRD', 'Design questions', 'Write the architecture', 'Approve the architecture', 'Split into stories', 'Write the tests', 'Plan the release', 'Build', 'Accept and release', 'Done'] as const;

export const serverSteps = (now: (typeof STEPS)[number]): object[] =>
  STEPS.map((stage, i) => {
    const here = STEPS.indexOf(now);
    const state = i < here ? 'done' : i === here ? 'now' : 'next';
    return { stage, label: LABELS[i], plain: '', who: 'POA', state, entered: i <= here ? AT : null, left: i < here ? LATER : null, ms: i <= here ? 60_000 : 0, visits: i <= here ? 1 : 0, finishedBy: i < here ? 'POA' : null };
  });

const CAN_NOTHING = { answer: false, decide: false, hold: false, cancel: false, reopen: false, retry: false, change: false, moveStories: false, askCode: false, makeRepository: false, openPull: false, runChecks: false, release: false };

export const serverCard = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: 'REQ-1001', title: 'Event reminders for alumni', askedBy: 'Asha', mine: false, origin: 'flightdeck', stage: 'brd_review', stageLabel: 'Approve the BRD', onHold: false, yourTurn: false,
  waiting: { by: 'people', who: 'A product owner, not the person who asked', what: 'A product owner reads the BRD and approves it or asks for changes.', since: AT, working: false, problem: null, stopped: false },
  stories: { done: 0, total: 0 }, toReview: 0, duplicateOf: null, jira: { key: 'FDT-1', url: 'https://jira.example/browse/FDT-1' }, createdAt: AT, updatedAt: AT, ...over,
});

export const serverActivity: object[] = [
  { id: 1, requestId: 'REQ-1001', at: AT, kind: 'raised', by: 'person', name: 'Asha', via: 'jira', text: 'Raised “Event reminders for alumni” in Jira.', from: null, to: 'analyse', data: {} },
  { id: 2, requestId: 'REQ-1001', at: LATER, kind: 'wrote', by: 'agent', name: 'POA', via: 'flightdeck', text: 'Wrote the BRD, version 1: 3 requirements.', from: 'analyse', to: 'brd_review', data: { version: 1 } },
];

const doc = (kind: string, version: number, over: object = {}): object => ({
  kind, version, title: `${kind}: Event reminders`, format: kind === 'mockup' ? 'html' : 'markdown', status: 'draft', decidedBy: null, decidedVia: null, decidedAt: null, note: null, meta: {}, createdAt: AT, ...over,
});

export const serverDetail = (over: Record<string, unknown> = {}, can: Partial<typeof CAN_NOTHING> = {}): Record<string, unknown> => ({
  ...serverCard(), source: 'Alumni register for an event and forget to come.', analysis: {}, needsDesign: true, design: { decisions: [], assumptions: [], openQuestions: [], confirmed: false }, lifecycle: serverSteps('brd_review'),
  questions: [], documents: [doc('brd', 1), doc('mockup', 1)], stories: [], storyCount: { done: 0, total: 0 }, code: [], checks: [], checkTargets: [], repository: null, activity: serverActivity,
  runs: [{ id: 1, agent: 'flightdeck-poa', job: 'analyse', status: 'ok', error: null, tries: 1, memory: { asked: true, question: 'What exists?', text: 'The events table exists.', confidence: 'checked' }, context: { sources: [], chars: 0 }, past: { requests: [] }, ms: 54_000, at: AT }],
  jiraItems: [], jiraWaiting: false, can: { ...CAN_NOTHING, ...can }, ...over,
});

/** A new project on GitHub, its repository made. */
export const serverPlace = (over: Record<string, unknown> = {}): object => ({
  name: 'visitor-log', home: 'github', homeName: 'GitHub', connected: true, made: true, chosenBy: 'Asha', madeBy: 'Kabir', madeAt: AT, inTeamMemory: false,
  repository: 'tle/visitor-log', url: 'https://github.example/tle/visitor-log', branch: 'main', remembered: [{ kind: 'pushed', text: 'S1 pushed to the branch feature/REQ-1001-S1.', at: AT }], ...over,
});
export const serverHomes = (github = true, aws = false): object[] => [{ id: 'github', name: 'GitHub', connected: github }, { id: 'aws', name: 'In-house AWS (CodeCommit)', connected: aws }];

export const serverStory = (ref: string, status: string): object => ({
  ref, title: `Story ${ref}`, status, origin: 'flightdeck', updatedAt: AT, jira: { key: `FDT-${ref.slice(1)}0`, url: `https://jira.example/browse/FDT-${ref.slice(1)}0`, status: 'To Do' },
  detail: { description: 'Do it', project: 'alumni', size: 'small', requirements: ['R1'], acceptance: ['Given a When b Then c'], tests: [], dependsOn: [] },
});
export const serverDoc = doc;

/** A decision this person may take back. */
export const serverBack = (over: Record<string, unknown> = {}): object => ({ to: 'brd_review', label: 'Approve the BRD', by: 'Rohan', at: LATER, drops: [], keeps: [], needsReason: false, ...over });

export const serverQuestion = (id: string, over: Record<string, unknown> = {}): object => ({
  id, stage: 'interview', kind: 'question', round: 1, roundTitle: 'Data', seq: 1, question: 'Where are reminders kept?', why: 'It decides the data model.', multi: false, answer: null, answeredBy: null, answeredVia: null, answeredAt: null,
  options: [{ label: 'Same database', description: 'It is there already', recommended: true }, { label: 'New database', description: '', recommended: false }], ...over,
});

// ------------------------------------------------------------------ code, tests and the release

/** What the Testing agent found, with one requirement not met. */
export const serverFindings = {
  summary: 'Reminders are saved, but one can be sent twice.', tests: { met: 2, notMet: 1, cannotTell: 1, total: 4 },
  requirements: [{ id: 'R1', verdict: 'met', why: 'The reminder is stored.' }, { id: 'R2', verdict: 'not_met', why: 'Nothing stops a second reminder.' }],
  security: [{ severity: 'low', file: 'src/reminders.ts', quote: 'log(user)', problem: 'It logs the person.', fix: 'Log the id only.' }, { severity: 'high', file: 'src/reminders.ts', quote: 'sql(`${id}`)', problem: 'The id goes into the query as it is.', fix: 'Pass it as a parameter.' }],
  unasked: [{ file: 'src/extra.ts', what: 'A page nobody asked for.' }],
};

/** One version of the code for a story, checked and waiting for a review. */
export const serverCode = (over: Record<string, unknown> = {}, inside: Record<string, unknown> | null = {}): Record<string, unknown> => ({
  ref: 'S1', version: 1, status: 'checked', autoRound: 0, summary: 'Saves a reminder for each event.', verdict: 'pass', tests: { met: 4, notMet: 0, cannotTell: 0, total: 4 }, askedBy: 'Dev', decidedBy: null, decidedVia: null,
  decidedAt: null, note: null, pullUrl: null, createdAt: AT, checkedAt: LATER, canDecide: false,
  inside: inside === null ? null : {
    feedback: '', notes: ['Set REMINDER_HOURS on the server.'], packages: [{ name: 'node-cron', why: 'It runs the reminders.' }], covers: [{ criterion: 1, test: 'saves a reminder' }],
    findings: null, files: [{ path: 'src/reminders.ts', action: 'new', lines: 2 }, { path: 'src/app.ts', action: 'change', lines: 1 }], readRepository: true, ...inside,
  },
  ...over,
});

/** Its files, asked for on their own. QA gets the hidden tests with it. */
export const serverCodeFull = (hiddenResults: object[] | null = null): object => ({
  ref: 'S1', version: 1, files: [{ action: 'new', path: 'src/reminders.ts', content: 'export const hours = 24;\n<b>not bold</b>' }, { action: 'change', path: 'src/app.ts', content: 'start();' }], hiddenResults,
});
export const serverHidden: object = { test: 'T1', requirement: 'R2', title: 'A second reminder is refused', verdict: 'not_met', file: 'src/reminders.ts', quote: 'send(user)', why: 'It sends without looking.' };

export const serverSmoke = (passed: boolean, over: object = {}): object => ({
  id: passed ? '11' : '12', kind: 'smoke', target: 'https://test.example', passed, runBy: 'Quinn', at: AT,
  result: { passed, steps: [{ name: 'The site opens', path: '/', passed: true, status: 200, ms: 120, problem: null }, { name: 'The health check answers', path: '/api/health', passed, status: passed ? 200 : 502, ms: 340, problem: passed ? null : 'It answered 502 instead of 200.' }] },
  ...over,
});
export const serverLoad = (passed: boolean): object => ({
  id: '13', kind: 'load', target: 'https://test.example', passed, runBy: 'Quinn', at: LATER,
  result: { passed, requests: 420, failed: 5, errorRate: 0.0119, p50: 90, p95: 910, max: 1_400, perSecond: 21, users: 10, seconds: 20, goal: { p95_ms: 800, max_error_rate: 0.01 }, problems: passed ? [] : ['95 of 100 answers took up to 910 ms, more than 800 ms.'] },
});

/** The two plans every request has once its stories are planned. */
const plans = (): object[] => [doc('test_plan', 1, { meta: { hiddenTests: 8, smoke: [{}, {}], load: { users: 10, seconds: 20 }, uat: ['Register, then look at your inbox.'], not_testable: [] } }), doc('release_plan', 2, { meta: { steps: 5, awsChanges: 1 } })];

/** The delivery with its stories in build. */
export const serverBuild = (over: Record<string, unknown> = {}, can: Partial<typeof CAN_NOTHING> = {}): Record<string, unknown> => serverDetail({
  stage: 'build', stageLabel: 'Build', lifecycle: serverSteps('build'), stories: [serverStory('S1', 'doing'), serverStory('S2', 'todo'), serverStory('S3', 'done')], storyCount: { done: 1, total: 3 },
  waiting: { by: 'people', who: 'Developers, tech leads and QA', what: 'The team builds the stories.', since: AT, working: false, problem: null, stopped: false }, repository: 'tle/alumni', documents: [doc('brd', 1, { status: 'approved' }), ...plans()], ...over,
}, can);

/** The result, waiting to be accepted. */
export const serverRelease = (over: Record<string, unknown> = {}, can: Partial<typeof CAN_NOTHING> = {}): Record<string, unknown> => serverDetail({
  stage: 'release', stageLabel: 'Accept and release', lifecycle: serverSteps('release'), stories: [serverStory('S1', 'done'), serverStory('S2', 'done')], storyCount: { done: 2, total: 2 },
  waiting: { by: 'people', who: 'QA, not the person who asked', what: 'QA looks at the result against the test plan and accepts it, or sends stories back.', since: AT, working: false, problem: null, stopped: false },
  documents: plans(), ...over,
}, can);
