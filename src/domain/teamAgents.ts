/**
 * What the team's developers built and FlightDeck keeps, from the Repo Agent Relay page (read 30 Nov 2026): the Context
 * Agent (built) and the Build Agent (design only). FlightDeck shows each build, where it fits the Blueprint, and the
 * conflicts the team must settle. Every claim below is taken from that page; FlightDeck's recommendations are marked
 * as such. The team's POA and Architecture Agent are not used any more: the Blueprint's own agents do that work.
 */

export type BuildStatus = 'live-blocked' | 'live' | 'demo' | 'built' | 'design';

export const BUILD_STATUS: Record<BuildStatus, { label: string; plain: string }> = {
  'live-blocked': { label: 'Live, blocked', plain: 'Deployed and working, but runs stop on an outside problem.' },
  live: { label: 'Live', plain: 'Deployed and working.' },
  demo: { label: 'Working demo', plain: 'Runs end to end on a laptop; not deployed for others.' },
  built: { label: 'Code built', plain: 'Code written and tested; not deployed yet.' },
  design: { label: 'Design only', plain: 'Designed on paper; no code yet.' },
};

export interface TeamSource {
  title: string;
  kind: 'pdf' | 'doc';
  /** Snapshot kept next to the agent cards. */
  file: string;
  url?: string;
}

export interface TeamBuild {
  id: string;
  name: string;
  /** One plain sentence. */
  what: string;
  status: BuildStatus;
  statusNote: string;
  source: TeamSource;
  /** FlightDeck agent ids this build implements, and how. */
  fills: { agentId: string; how: string }[];
  /** The build's own flow, in order. */
  flow: { step: string; detail: string }[];
  can: string[];
  cannot: string[];
  numbers: { label: string; value: string }[];
  runsOn: { label: string; value: string }[];
  /** Its gates and how FlightDeck maps them onto H0–H6 and L0–L4. */
  gates: { theirs: string; ours: string }[];
  limits: string[];
  ownerDecisions: string[];
}

const RELAY_SRC: TeamSource = { title: 'Repo Agent Relay', kind: 'pdf', file: 'agent-cards/sources/Repo-Agent-Relay.pdf' };

export const TEAM_BUILDS: TeamBuild[] = [
  {
    id: 'context-agent',
    name: 'Context Agent (Repo Agent Relay, part 1)',
    what: 'On every push it reads the repo back and writes one fresh schematic document, repo-context.md, into OpenWebUI’s Knowledge store.',
    status: 'built',
    statusNote: 'Code built: repo reader, schematic generator, Knowledge uploader. Still open: confirm the Knowledge API paths, pick a pilot repo, deploy the Lambda and EventBridge rule, run a test push.',
    source: RELAY_SRC,
    fills: [{ agentId: 'devops', how: 'The “keep the knowledge base fresh on every merge” job the Blueprint gives the AWS DevOps agent.' }],
    flow: [
      { step: 'Push', detail: 'A push to any branch in CodeCommit fires an EventBridge rule.' },
      { step: 'Read', detail: 'A Lambda with a read-only role calls GetFolder and GetFile.' },
      { step: 'Summarise', detail: 'The OpenWebUI LLM summarises what it read.' },
      { step: 'Write', detail: 'It replaces the one schematic file in that repo’s Knowledge collection.' },
    ],
    can: ['Read repo structure and files', 'Ask the OpenWebUI LLM to summarise them', 'Replace one file in that repo’s Knowledge collection'],
    cannot: ['Write, commit or push to any repo (PutFile, GitPush, CreateCommit not granted)', 'Create or merge branches or pull requests', 'Touch anything outside CodeCommit and OpenWebUI’s Knowledge API'],
    numbers: [{ label: 'Writes to CodeCommit', value: '0 (not in its IAM policy)' }],
    runsOn: [
      { label: 'Trigger', value: 'CodeCommit push → EventBridge → Lambda' },
      { label: 'Store', value: 'OpenWebUI Knowledge (repo-context.md per repo)' },
    ],
    gates: [{ theirs: 'None needed (read-only)', ours: 'L0 · do it and log it' }],
    limits: ['Not deployed yet', 'One LLM-written summary per repo, not structured facts'],
    ownerDecisions: ['Pick the pilot repo', 'Confirm where OpenWebUI runs and which model writes the summary'],
  },
  {
    id: 'build-agent',
    name: 'Build Agent (Repo Agent Relay, part 2)',
    what: 'Reads the repo’s schematic, writes the change on its own branch, checks it in a sandbox and opens a pull request for a person to merge.',
    status: 'design',
    statusNote: 'Design only. Not started: branch and PR logic, the Jira-agent handoff format, approval-rule templates on protected branches.',
    source: RELAY_SRC,
    fills: [{ agentId: 'coding', how: 'The Coding agent’s inner loop: Intake → Context → Plan → Generate → Verify → Package, with no merge rights.' }],
    flow: [
      { step: 'Intake', detail: 'Parse the ticket spec.' },
      { step: 'Context', detail: 'Repo schematic plus the shared coding standards.' },
      { step: 'Plan', detail: 'Files and approach.' },
      { step: 'Generate', detail: 'Writes the diff.' },
      { step: 'Verify', detail: 'The repo’s own lint, test and build in a throwaway sandbox; failures retry, bounded.' },
      { step: 'Package', detail: 'Commit and pull request, with a summary for the human reviewer.' },
    ],
    can: ['Create a new branch (never main or master)', 'Commit and push to that branch only', 'Open a pull request and hand it to a human'],
    cannot: ['Merge a pull request, under any circumstance', 'Push to a protected branch', 'Delete branches or force-push'],
    numbers: [{ label: 'Merge rights', value: 'none (CodeCommit approval rules enforce it)' }],
    runsOn: [{ label: 'Credentials', value: 'Its own, separate from the Context Agent’s' }],
    gates: [
      { theirs: 'Human approves and merges', ours: 'H4 · a reviewer who is not the author' },
      { theirs: 'Ticket spec from the Jira agent', ours: 'H3 · the developer types /agent build and /confirm' },
    ],
    limits: ['No code yet'],
    ownerDecisions: ['Agree the hand-off format with Flight Control', 'Use the DevOps standards’ branch names'],
  },
];

// ---------------------------------------------------------------- coverage

export type Cover = 'full' | 'partial' | 'none';

export interface CoverageRow {
  role: string;
  agentId?: string;
  context: Cover;
  build: Cover;
  note: string;
}

export const COVERAGE: CoverageRow[] = [
  { role: 'Intake', agentId: 'intake', context: 'none', build: 'none', note: 'Not in the team’s builds; FlightDeck’s own agent does it.' },
  { role: 'Requirements', agentId: 'requirements', context: 'none', build: 'none', note: 'Not in the team’s builds; FlightDeck’s own agent does it.' },
  { role: 'UX/UI', agentId: 'uxui', context: 'none', build: 'none', note: 'Not in the team’s builds; FlightDeck’s own agent does it.' },
  { role: 'Specs & Architect', agentId: 'specs', context: 'none', build: 'none', note: 'Not in the team’s builds. FlightDeck’s own agent writes the BRD, the design and the tech spec.' },
  { role: 'AWS DevOps', agentId: 'devops', context: 'partial', build: 'partial', note: 'The relay covers knowledge freshness and branch + PR; scan summaries, promotions, rollback and releases are not built.' },
  { role: 'Coding', agentId: 'coding', context: 'none', build: 'full', note: 'Build Agent is a full design of the Coding agent’s inner loop, with no code yet.' },
  { role: 'Testing', agentId: 'testing', context: 'none', build: 'partial', note: 'The Build Agent checks its own change; hidden acceptance tests, UAT guides and load tests stay with Testing.' },
  { role: 'Flight Control', context: 'none', build: 'none', note: 'H0–H6, L0–L4, walls, budgets and the black box are FlightDeck’s.' },
];

// ---------------------------------------------------------------- conflicts to settle

export type Severity = 'high' | 'medium' | 'low';
export type ConflictArea = 'Orchestration' | 'Memory' | 'Security & privacy' | 'Standards & quality' | 'Interfaces' | 'Maturity & cost';

export interface TeamConflict {
  id: string;
  area: ConflictArea;
  severity: Severity;
  title: string;
  builds: string[];
  /** What the team build does vs what the design says. */
  conflict: string;
  why: string;
  /** FlightDeck's recommendation. */
  fix: string;
  /** Where the demo shows the answer. */
  to?: string;
  sources: { doc: string; quote: string }[];
}

export const TEAM_CONFLICTS: TeamConflict[] = [
  {
    id: 'three-rulebooks', area: 'Standards & quality', severity: 'medium', builds: ['Build Agent'],
    title: 'Three rulebooks for “good engineering”',
    conflict: 'Engineering management agreed 62 mandatory architecture standards, the DevOps Engineering Standards have an 18-item pre-PR checklist, and the Build Agent reads “one shared coding standards doc”.',
    why: 'Agents could pass one rulebook and fail another, and nobody knows which wins.',
    fix: 'One standards registry with stable IDs: the 18 checklist items get IDs next to the 62, every agent proves compliance by ID, and Flight Control checks the table.',
    to: '/team',
    sources: [
      { doc: 'Blueprint v4', quote: 'The 18-item pre-PR checklist, split between agents and people' },
    ],
  },
  {
    id: 'two-memories', area: 'Memory', severity: 'medium', builds: ['Context Agent'],
    title: 'Two memories of the same code',
    conflict: 'The Context Agent keeps an LLM-written repo-context.md in OpenWebUI Knowledge. The knowledge-graph design keeps parser facts in PostgreSQL, marked fact, inferred or proposed.',
    why: 'A summary can be wrong without anyone noticing, and agents would get two answers to “what writes this column?”.',
    fix: 'One memory gateway. The graph is the source of truth; repo-context.md becomes a “proposed” summary tied to the graph’s commit, refreshed by the same push event.',
    to: '/memory',
    sources: [
      { doc: 'Repo Agent Relay', quote: 'writes a fresh schematic document forward into OpenWebUI’s Knowledge store' },
      { doc: 'Knowledge graph design', quote: 'Every box and edge above comes from a parser or the database catalog, never from the model.' },
    ],
  },
  {
    id: 'direct-handoff', area: 'Orchestration', severity: 'medium', builds: ['Build Agent'],
    title: 'The Jira agent hands work straight to the Build Agent',
    conflict: 'The relay’s design passes the ticket spec from the Jira agent to the Build Agent directly. In the Blueprint, agents never message each other, and the Coding agent starts only after /agent build and /confirm.',
    why: 'A direct hand-off skips the readback and the developer’s choice at H3.',
    fix: 'The ticket spec goes through Flight Control with a readback; the Build Agent starts on /agent build + /confirm.',
    to: '/requests/r-1036',
    sources: [
      { doc: 'Repo Agent Relay', quote: '1 — ticket spec: requirement + target repo' },
      { doc: 'Blueprint v4', quote: 'Agents never message each other directly, so no hand-off happens off the record' },
    ],
  },
  {
    id: 'branch-names', area: 'Interfaces', severity: 'medium', builds: ['Build Agent'],
    title: 'Branch names break the DevOps standards',
    conflict: 'The Build Agent creates branches like agent/feature-xyz. The DevOps standards allow only feature/ and fix/ branches from dev, with the JIRA key in the name.',
    why: 'CI/CD, the scan gates and the promotion path only recognise the standard names.',
    fix: 'Branches are feature/<jira-key>-<short-description> or fix/…, created by the AWS DevOps agent with the spec pack inside.',
    to: '/requests/r-1036',
    sources: [
      { doc: 'Repo Agent Relay', quote: '3 — CreateBranch agent/feature-xyz' },
      { doc: 'Blueprint v4', quote: 'Branches: only feature/ and fix/, from dev, promoted dev → uat → master by pull request.' },
    ],
  },
  {
    id: 'walls-tests', area: 'Standards & quality', severity: 'medium', builds: ['Build Agent'],
    title: 'Builders checking their own work',
    conflict: 'The Build Agent verifies its own change in a sandbox before handing over. The jury asked that whoever builds never certifies, and that hidden acceptance tests stay with QA.',
    why: 'Self-checks are useful, but they are not independent proof.',
    fix: 'The Build Agent’s sandbox runs lint, unit tests and build only. Hidden acceptance tests run in the test lane, on the test side of the wall.',
    to: '/rules',
    sources: [
      { doc: 'Repo Agent Relay', quote: 'a self-check pass before anything reaches a human' },
      { doc: 'Jury response', quote: 'The Coding agent gets the acceptance criteria, not the test cases' },
    ],
  },
  {
    id: 'pilot-readiness', area: 'Maturity & cost', severity: 'medium', builds: ['Build Agent', 'Context Agent'],
    title: 'What still stands between the builds and the pilot',
    conflict: 'The Build Agent has no code and the Context Agent is not deployed. Neither has an evaluation set yet.',
    why: 'The pilot starts in January; the live run is 18–31 December.',
    fix: 'By 18 Dec: deploy the Context Agent on one pilot repo, and build 20–30 finished requests as an evaluation set for every agent.',
    to: '/roadmap',
    sources: [
      { doc: 'Repo Agent Relay', quote: 'Not started: Build Agent — branch/PR logic, Jira-agent handoff format, approval rule templates on protected branches' },
    ],
  },
];

// ---------------------------------------------------------------- patterns worth adopting everywhere

export const TEAM_PATTERNS: { pattern: string; from: string; adopt: string }[] = [
  { pattern: 'The model proposes; code decides', from: 'the team’s first builds', adopt: 'Every agent’s output passes schema and deterministic checks in Flight Control before it moves on.' },
  { pattern: 'Success is evidence, not a claim', from: 'the team’s first builds', adopt: 'The test lane reruns tests and compares the real diff with what the builder says it changed.' },
  { pattern: 'Approval bound to a version hash', from: 'the team’s first builds', adopt: 'H2 approvals name the exact mockup and spec versions; any change needs a new approval.' },
  { pattern: 'The human as a tool, readback enforced in code', from: 'the team’s first builds', adopt: 'Agent questions arrive as structured multiple-choice cards in the morning list; output tools stay locked until the readback is confirmed.' },
  { pattern: 'A decision catalogue with ask-when and skip-when rules', from: 'the team’s first builds', adopt: 'Intake and Specs ask only the questions that are open and important, recommended answer first.' },
  { pattern: 'Non-negotiables proved by ID', from: 'the team’s first builds', adopt: 'One standards registry; every spec and pull request carries a compliance table that code checks.' },
  { pattern: 'Read-only by IAM, not by prompt', from: 'Context Agent', adopt: 'Every agent’s AWS role grants only its listed actions; the Build Agent has no merge permission at all.' },
  { pattern: 'Signed webhooks and idempotency keys', from: 'the team’s first builds', adopt: 'Every way into Flight Control (Google Chat, email, Mochi, other apps) is signed and safe to repeat.' },
];

// ---------------------------------------------------------------- decisions for the team

export const TEAM_DECISIONS: { question: string; recommended: string; owner: string }[] = [
  { question: 'Which memory is the source of truth?', recommended: 'The PostgreSQL project graph; repo-context.md is a proposed summary behind the same gateway.', owner: 'Pipeline owner' },
  { question: 'One standards registry for the 62 and the 18?', recommended: 'Yes, with stable IDs, owned jointly by engineering management and the DevOps standards author.', owner: 'Tech lead + Sr Cloud Administrator' },
  { question: 'Pilot repo for the Context Agent', recommended: 'crm_portal (its graph slice is already modelled).', owner: 'Tech lead' },
];

export function buildById(id: string): TeamBuild | undefined {
  return TEAM_BUILDS.find((b) => b.id === id);
}

/** Team builds that implement a FlightDeck agent. */
export function buildsFor(agentId: string): TeamBuild[] {
  return TEAM_BUILDS.filter((b) => b.fills.some((f) => f.agentId === agentId));
}
