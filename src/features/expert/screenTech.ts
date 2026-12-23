import { DEMO_DATA } from '../../config/demoData';
import { JIRA_LINK_PATH, longestPathMatch, OPPORTUNITY_RADAR_PATH } from '../../domain/screens';

/**
 * Expert view: how each screen works in the real build. Kept to what the Blueprint, the KG
 * architecture and this app already state (Flight Control on Step Functions, one memory gateway,
 * ask_ai() to Claude on Bedrock India, the readback protocol, walls, L0–L4, the pilot fence).
 */

export interface ScreenTech {
  path: string;
  runsOn: string;
  data: string;
  messages: string;
  rules: string;
}

export const SCREEN_TECH: readonly ScreenTech[] = [
  {
    path: '/',
    runsOn: 'FlightDeck reads Flight Control state (AWS Step Functions) through the memory gateway.',
    data: 'Your open gates, agent questions (UNABLE) and today’s AI spend, filtered by your role’s permissions.',
    messages: 'HANDOFF → READBACK → CONFIRM → WORKING → DONE per request, shown as a live feed.',
    rules: 'Every panel checks a permission; walls hide hidden tests, builder prompts and code.',
  },
  {
    path: '/requests',
    runsOn: 'Pilot: TDRF stays the record and JIRA holds the build tickets, through connectors. Later, FlightDeck owns the record.',
    data: 'Request → case file (BRD, mockup, spec, hidden tests, diff, evidence) across 15 steps and gates H0–H6.',
    messages: 'Every hand-off is read back before work starts; unclear work becomes an UNABLE question to a named person.',
    rules: 'canSeeArtifact(): hidden tests, agent prompts and the code diff are shown or hidden by role.',
  },
  {
    path: '/delivery',
    runsOn: 'FlightDeck’s server (flight_deck_backend, src/delivery) → five agents in TLE’s Open WebUI: flightdeck-poa, -architect, -tester, -devops and -coder. No agent key reaches the browser. The page looks again every 5 s while an agent works, every 20 s otherwise.',
    data: 'Postgres: delivery_requests, documents (every version), questions, stories, code (every version, with its findings), smoke and load tests, runs and events. The lifecycle is worked out from the events alone, so it always matches the activity.',
    messages: 'Before each job Flight Control looks up project memory, business context, the case file and past requests. Every answer is checked by code (schema, quotes, coverage, standards) and goes back with what was wrong, at most 3 times.',
    rules: 'deliveryRules.ts decides who may do what, the same for a move here or in Jira: the BRD needs a product owner, the architecture a tech lead or the Head of Technology, code a developer or tech lead who did not ask for it, the result QA; nobody approves their own request. Hidden tests leave the server only for QA, the Head of Technology and Security.',
  },
  {
    path: '/delivery/new',
    runsOn: 'POST /api/delivery/requests. Files go to /api/delivery/read-files first, which sends their words back to the form.',
    data: 'Text and up to 5 files (PDF, Word, PowerPoint, Excel, CSV, text, JSON, HTML). Only the words are kept; personal details are hidden first.',
    messages: 'A key made once per form means a double click raises one request. While someone types, POST /api/delivery/similar looks for earlier requests like it; it never blocks sending.',
    rules: 'Seats without “Raise a request” (Security, Cloud) are refused by the server, not only hidden. At most 60 new requests a day, 10 for one person.',
  },
  {
    path: '/delivery/crew',
    runsOn: 'GET /api/delivery/crew, looked up again every 10 s while the page is in sight. Flight Control is the engine in flight_deck_backend (src/delivery/engine.ts): plain rules, no model.',
    data: 'Counts from delivery_runs and radar_runs over 7 days, with today in India time. Which agents exist is asked from Open WebUI, at most once a minute.',
    messages: 'One job for one request at a time, a few at once over all. A job that stays silent for 5 minutes is taken back; one that failed 3 times waits for a person.',
    rules: 'Only seats with “See every request” may open it, and the server checks that again. It only reads: nothing on it starts, stops or decides.',
  },
  {
    path: JIRA_LINK_PATH,
    runsOn: 'Jira Cloud REST API v3, called by FlightDeck’s server with one token. It reads what changed every minute, and at once when Jira calls the webhook.',
    data: 'jira_links (which item is which request, document or story), jira_people (whose account is which seat) and what each item looked like last time.',
    messages: 'Request → item with the BRD, mockup and architecture attached; stories below it; questions and approvals as sub-tasks. Changes in Jira run the same actions as the buttons here.',
    rules: 'A linked person’s move counts with their seat’s rights. Anyone else’s approval is put back, with a comment that says who can.',
  },
  {
    path: '/requests/new',
    runsOn: 'PII Shield runs in front of storage; the Intake agent calls ask_ai() → Claude on Bedrock (India region).',
    data: 'Only the redacted text is stored, split into needs and matched against open requests and live features.',
    messages: 'Intake → Flight Control: HANDOFF with each need, marked new, already exists or already requested.',
    rules: 'Nothing starts until the requester picks what to take up (H0).',
  },
  {
    path: '/approvals',
    runsOn: 'Each gate pauses the request’s Step Functions flow; your answer resumes it.',
    data: 'Gates H0–H6, command approvals L2–L4 and agent questions, each signed with person, role and time.',
    messages: 'DECISION goes back to the agent, which ACKs; HOLD and RESUME; ESCALATE one level when nobody answers in time.',
    rules: 'Nobody approves their own work; L4 needs two or three owner keys; the level comes from 5 impact factors plus floors.',
  },
  {
    path: '/crew',
    runsOn: 'Agents run behind Flight Control; every model call goes through one adapter, ask_ai().',
    data: 'Agent cards: lane, brain, subagents, commands, permissions, daily ceiling, status (Draft → Trial → Shadow → Live), version.',
    messages: 'Agents never talk to each other: Flight Control routes every HANDOFF and checks every READBACK.',
    rules: 'Lane walls; a daily spend ceiling per agent; any agent can be paused by the people allowed to.',
  },
  {
    path: '/crew/subagents',
    runsOn: 'Subagents are tools, rules or prompts a main agent calls inside its own turn. They hold no memory.',
    data: 'Sharing: shared, restricted to named agents, or exclusive. Kind: AI, rules or tool.',
    messages: 'Results go back to the calling agent only, never across a lane.',
    rules: 'canUseSubagent() checks the wall before exclusivity, so even a shared subagent stops at a wall.',
  },
  {
    path: '/team',
    runsOn: 'Read from the developers’ own documents: POA handbook, Repo-Agent-Relay and the Architecture Agent doc.',
    data: '5 builds × 9 Blueprint roles; 16 conflicts, each with source quotes and a proposed fix.',
    messages: 'POA manifests (TOML) and agent cards (JSON) map onto one card format.',
    rules: 'Team agents join as Trial or Shadow; nothing goes Live without the pipeline owner.',
  },
  {
    path: '/hangar',
    runsOn: 'The builder writes an agent card checked against a zod schema; every change is a new version.',
    data: 'Lane, model through ask_ai(), subagents, commands, permissions, daily ceiling and an owner.',
    messages: 'New agents start as Draft and run in Trial and Shadow before Live.',
    rules: 'Wall checks on the lane and every subagent; a budget ceiling is required; roll back to any version.',
  },
  {
    path: '/hangar/import',
    runsOn: 'Agent cards (.json) and POA manifests (.toml) are parsed in the browser; nothing is sent anywhere.',
    data: 'Mapped to the one card format: lane from task types, POA permissions → FlightDeck commands.',
    messages: 'Anything that can’t be mapped comes back as a warning, never a silent drop.',
    rules: 'Pasted secrets (sk-…, Bearer, api_key=) are refused; reserved and duplicate keys are rejected.',
  },
  {
    path: '/memory',
    runsOn: 'PostgreSQL project graph behind one memory gateway; agents never query it directly.',
    data: '14 node and 14 edge types; every edge is a fact, inferred or proposed; re-indexed on every merge and every night.',
    messages: 'Each task gets a context pack built by a wall-aware query.',
    rules: 'Hidden tests never reach the build lane’s pack; a lesson becomes a rule only after a tech lead approves it.',
  },
  {
    path: '/budgets',
    runsOn: 'Real build: token and AWS costs are read per call; ceilings are enforced in Flight Control.',
    data: 'Monthly budget per department, charged to the department that raised the request; daily ceiling per agent.',
    messages: 'Alerts at 50%, 80% and 100%; top-up requests go to Finance.',
    rules: 'At 100% the department’s policy applies; Finance and the Head of Technology set budgets and the company cap.',
  },
  {
    path: '/rules',
    runsOn: 'Real build: the permission matrix is the source of truth, with roles from the company directory.',
    data: 'Roles × permissions, wall-locked cells nobody can switch on, and L0–L4 from 5 impact factors.',
    messages: 'A change applies at once to every screen, menu and agent action for that role.',
    rules: 'Floors: personal data and spend over ₹10,000 never score below L3.',
  },
  {
    path: '/controls',
    runsOn: 'Switches live in Flight Control’s configuration, versioned, with an Undo.',
    data: 'Auto-fix switches per environment (dev, UAT, production), agent pauses and a per-request agent switch.',
    messages: 'A switch turns an approval into L1 “do and tell”: the agent acts, then reports.',
    rules: 'Production switches need the manager or the Head of Technology.',
  },
  {
    path: '/automations',
    runsOn: 'Rules live in Flight Control’s versioned configuration. Events arrive through EventBridge: CodePipeline stages, CloudWatch alarms, scan reports, FlightDeck’s own events, and EventBridge Scheduler for clock triggers.',
    data: 'Automation = trigger + scope (project, environment) + one catalogue command + mode + who is told + daily cap + owner, snapshotted when saved; every run is kept.',
    messages: 'A matching event becomes a HANDOFF to the agent that owns the command; it READBACKs, acts or raises a COMMAND for approval, then DONE. Messenger posts to Google Chat with the Undo.',
    rules: 'Level from the catalogue; L1 needs the environment’s switch permission; L4 never; a test (dry run) before on; daily cap; an automation never fires on the event its own action caused.',
  },
  {
    path: '/audit',
    runsOn: 'A write-once log of every message, command and decision.',
    data: 'Who, which role, what, when and on which request, including every time a safeguard fired.',
    messages: 'Every readback-protocol message and gate decision lands here.',
    rules: 'Read-only for everyone who can open it; filter by person, agent or kind.',
  },
  {
    path: '/scoreboard',
    runsOn: 'Computed from pipeline events, compared with the TDRF and JIRA baselines.',
    data: 'Request age, rework loops, first-pass rate and spend; department and agent leaderboards.',
    messages: 'Numbers marked * are estimates until the Auditor validates the baseline.',
    rules: 'Teams and agents are ranked; individuals never are.',
  },
  {
    path: '/roadmap',
    runsOn: 'Phases: connected to TDRF and JIRA → synced → native, ending in one app.',
    data: 'Retirement plan per tool: Connect → Co-pilot → Own the record → Retire.',
    messages: 'Each gap this version fills links to the screen that shows it.',
    rules: 'Pilot fence: screens, APIs and queries only, with no new tables or columns.',
  },
  {
    path: OPPORTUNITY_RADAR_PATH,
    runsOn: 'Three scouts: Work Discovery reads TDRF, JIRA and Mochi; product scouts run read-only SQL (Digivarsity Q1–Q9) on a replica; the Market Scout reads public sources (M1–M9) on a schedule, as Radar automations that are tested before they go on. AI steps are agents in TLE’s Open WebUI (radarAgents.json, synced by npm run agents:sync on FlightDeck’s API), reached through FlightDeck’s API (flight_deck_backend, super admin only) so no key ever reaches the browser. Before Fit & Size and Proposal get a job, the API asks the team’s project memory (a code knowledge graph of TLE’s projects: alumni and trainers_portal_android) with the Radar’s own key, tagged RADAR-<card>; answers marked unconfirmed reach the agent as leads, not facts. Flight Control’s steps use no AI.',
    data: 'Inside: totals only, groups under 5 hidden. Outside: signal cards with source link and date; ' + (DEMO_DATA ? 'the walkthrough’s scores are samples.' : 'agents suggest, a person sets every score.'),
    messages: 'Each board pick becomes a normal FlightDeck request with every gate; the 30-day result goes to the Auditor.',
    rules: 'Rank = (value × confidence × risk factor − first-year cost) ÷ weeks to proof; threats count enrolments at risk; money with no Finance line is not counted. Radar layout is pure (domain/radarScope.ts). Radar automations (domain/radarAutomations.ts) are separate from Tech’s: a test (dry run) first, switch on after one, Simple view offers one next step per row, “ask” keeps the approval, daily cap, board seats and pipeline owner manage. Super admin only: the menu shows it to the super admin alone, the page refuses everyone else, and the API refuses its agent and memory calls to any other sign-in.',
  },
];

export function techForPath(pathname: string): ScreenTech | undefined {
  return longestPathMatch(SCREEN_TECH, pathname);
}
