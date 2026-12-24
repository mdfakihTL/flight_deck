import type { ScreenTech } from './screenTech';

/** Demo data off: what really runs behind a screen today, where that differs from the plan. Kept true to flight_deck_backend (src/delivery). */

type Said = Partial<Omit<ScreenTech, 'path'>>;

export const LIVE_TECH: Readonly<Record<string, Said>> = {
  '/': {
    runsOn: 'GET /api/floor on FlightDeck’s server, looked at again every 4 s while an agent works and every 20 s otherwise.',
    data: 'Your open gates, agent questions and this month’s AI spend, worked out from the case files and the record of every agent call.',
  },
  '/requests': {
    runsOn: 'Flight Control is the engine in flight_deck_backend (src/delivery/engine.ts): plain rules, no AI. It runs up to three agent jobs at a time, each checked by code before it counts.',
    data: 'Postgres: delivery_requests, documents (every version), questions, stories, code, runs and events. JIRA mirrors one project when it is connected.',
    messages: 'Every message of the case file is a row in delivery_events. An answer that fails its checks goes back to the agent, three tries in all; then a person decides.',
    rules: 'The walls hold on the server: hidden tests, build notes and code never leave it for a seat that may not see them.',
  },
  '/requests/new': {
    runsOn: 'POST /api/floor/requests. The Intake agent (fd-intake) sorts it, and the Duplicate Finder (fd-sub-dup-finder) checks each need, both in TLE’s Open WebUI.',
    data: 'Personal details are removed before anything is stored or sent to a model. A key made for each message means a double click raises one request.',
    messages: 'Before the job, project memory, business context and earlier requests are looked up; a need counts as “asked for already” only with the number of that request.',
  },
  '/approvals': {
    runsOn: 'POST /api/floor/requests/:id/gate. The next step starts in the same second the last signature is in.',
    messages: 'A decision carries the time the gate opened, so nobody signs something newer than what they read. Whoever may decide can also take it back until the next gate.',
    rules: 'Checked on the server: one person never gives both signatures, nobody reviews what they built, and only the person who asked picks and accepts. The same rules hold for a move in JIRA.',
  },
  '/crew': {
    runsOn: 'Eight main agents and their subagents run in TLE’s Open WebUI on Gemini 3.8 Flash (fd-…, fd-sub-…), called only by FlightDeck’s server. The others are designs for later phases.',
    data: 'Jobs, first-time-right and cost come from delivery_runs, where every call is kept with its prompt, its answer and what it looked up.',
    messages: 'An agent never calls another: Flight Control starts each job and hands over what it needs. Tools only read, and the server runs them.',
    rules: 'Pausing an agent and its daily ceiling work for real and are checked before every job. Other changes to a card stay in this browser.',
  },
  '/budgets': {
    runsOn: 'The Cost Meter in flight_deck_backend (money.ts) counts the tokens of every call at ₹175 a million.',
    messages: 'Checked before every job. A request that waits for money says so, and goes on by itself when a budget is raised.',
    rules: 'A budget nobody set limits nothing. At 100% the department’s policy applies; urgent work goes on.',
  },
  '/controls': {
    runsOn: 'Agent pauses are kept on FlightDeck’s server (floor_settings) and stop the next job. The auto-fix switches are a design: no deploy pipeline is connected.',
  },
  '/automations': {
    runsOn: 'A design so far: no events from deploys, scans or alarms reach FlightDeck, so nothing here runs by itself. What you write is kept in this browser.',
  },
  '/audit': {
    runsOn: 'delivery_audit on FlightDeck’s server: what people did, what was refused, and what the PII Shield removed.',
    data: 'Who, in which seat, what, when and on which request. When the super admin sat in a seat, it says so.',
  },
};
