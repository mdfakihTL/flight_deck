/** What the orchestrator sees, the way FlightDeck's server sends it, for the tests. */

const AT = '2026-12-23T04:00:00.000Z';
const NONE = { ok: 0, failed: 0, notUsed: 0 };

export const serverMember = (id: string, name: string, over: Record<string, unknown> = {}): Record<string, unknown> => ({
  id, name, team: 'delivery', does: `What the ${name} does.`, jobs: ['Its one job'], model: 'gemini-3.8-flash', connected: true, now: [], queued: 0, today: NONE, week: NONE, averageMs: null, rewrites: 0,
  read: { jobs: 0, memory: 0, context: 0, past: 0 }, last: null, ...over,
});

export const serverCrew = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  orchestrator: {
    name: 'Flight Control', what: 'Plain rules, no AI. It decides whose turn it is.', running: 1, waiting: 2, places: 3, limits: { jobsToday: 14, jobsADay: 400, perRequest: 80, perPerson: 200, tries: 3, sendsBack: 2 },
  },
  agents: [
    serverMember('flightdeck-poa', 'POA', { today: { ok: 4, failed: 0, notUsed: 0 }, week: { ok: 20, failed: 1, notUsed: 2 }, averageMs: 54_000, rewrites: 3, read: { jobs: 20, memory: 18, context: 9, past: 4 }, last: { at: AT, ok: true, request: 'REQ-1001', error: null } }),
    serverMember('flightdeck-coder', 'Coding agent', {
      now: [{ request: 'REQ-1002', title: 'Fee receipts', job: 'Writing the code for S1', since: AT }], queued: 1, today: { ok: 1, failed: 1, notUsed: 0 }, week: { ok: 2, failed: 1, notUsed: 0 },
      last: { at: AT, ok: false, request: 'REQ-1001', error: 'Open WebUI did not answer.' },
      tools: [{ name: 'read_code_file', plain: 'Reads a file in the project’s repository', ready: true, uses: 3 }, { name: 'look_up_table', plain: 'Looks up a table', ready: false, uses: 0 }],
      instructions: 'You are FlightDeck Coder: the developer of the crew.',
    }),
    serverMember('flightdeck-tester', 'Testing agent', { connected: null }),
    serverMember('flightdeck-scout', 'News Scout', { team: 'radar', jobs: [], connected: false, read: null }),
  ],
  watch: [
    { kind: 'failed', request: 'REQ-1001', title: 'Event reminders for alumni', text: 'Coding agent gave up after 3 tries: Open WebUI did not answer. Open it and press “Try again”.', since: AT },
    { kind: 'jira', request: '', title: 'Jira', text: 'Jira has not answered for an hour.', since: AT },
  ],
  repository: 'tle/alumni', homes: [{ id: 'github', name: 'GitHub', connected: true }, { id: 'aws', name: 'In-house AWS (CodeCommit)', connected: false }],
  projects: [{ name: 'visitor-log', about: 'An app for visitors.', home: 'GitHub', repository: 'tle/visitor-log', url: 'https://github.example/tle/visitor-log', branch: 'main', inTeamMemory: false }], ...over,
});

/** The server names who asked only when this person may open it. */
export const serverAlike = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: 'REQ-1001', title: 'Event reminders for alumni', stage: 'build', stageLabel: 'Build', askedByName: 'Asha', score: 0.7, createdAt: AT, mayOpen: true, ...over,
});
