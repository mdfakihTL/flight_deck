import type { ModelChoice, Subagent } from '../domain/types';

const HAIKU: ModelChoice = { provider: 'bedrock-india', model: 'Claude Haiku 5.5', tier: 'fast' };
const SONNET: ModelChoice = { provider: 'bedrock-india', model: 'Claude Sonnet 5.5', tier: 'balanced' };
/** What FlightDeck's own agents run on today, in TLE's Open WebUI. */
const GEMINI: ModelChoice = { provider: 'ai-api', model: 'Gemini 3.8 Flash', tier: 'fast' };
const CHECKER: ModelChoice = { provider: 'bedrock-india', model: 'Claude Opus 5.5', tier: 'deep', note: 'Different model from the builders' };

type SubSeed = Omit<Subagent, 'status' | 'version'> & Partial<Pick<Subagent, 'status' | 'version'>>;

function sub(s: SubSeed): Subagent {
  return { status: 'live', version: 'v1.0', ...s };
}

/**
 * Subagents: small specialists the main agents call. They hold no memory of their own.
 * Shared ones serve every lane; lane-private ones never cross a wall.
 */
export const SEED_SUBAGENTS: Subagent[] = [
  // ------------------------------------------------ shared by everyone (wall-safe common services)
  sub({ id: 'pii-shield', name: 'PII Shield', icon: 'shield-check', kind: 'rules', scope: 'shared', lane: 'any', wallSafe: true, phase: 1,
    purpose: 'Finds and removes personal data (names of outsiders, phone numbers, Aadhaar, PAN, roll numbers, marks) before anything enters a case file. Plain code, not a model (control E1).',
    usedBy: ['intake', 'requirements', 'uxui', 'specs', 'devops', 'coding', 'testing'], tools: ['Pattern rules', 'Attachment blocker'], callsMonth: 4120, costPerCall: 0, version: 'v2.1' }),
  sub({ id: 'kg-navigator', name: 'Graph Navigator', icon: 'waypoints', kind: 'tool', scope: 'shared', lane: 'any', wallSafe: true, phase: 1,
    purpose: 'Asks the project graph: get_table, who_writes, endpoint_impl, callers_of, tests_for, similar_feature. Every answer carries the graph commit; walls apply.',
    usedBy: ['intake', 'requirements', 'uxui', 'specs', 'devops', 'coding', 'testing'], tools: ['Memory gateway (MCP)'], callsMonth: 9630, costPerCall: 0.2, version: 'v1.3' }),
  sub({ id: 'notifier', name: 'Messenger', icon: 'send', kind: 'tool', scope: 'shared', lane: 'any', wallSafe: true, phase: 1,
    purpose: 'Sends updates in the channel the person used: Google Chat cards, email, JIRA comments. Always in plain words.',
    usedBy: ['intake', 'requirements', 'devops'], tools: ['Google Chat app', 'SES email', 'JIRA comments'], callsMonth: 2210, costPerCall: 0.05 }),
  sub({ id: 'plain-writer', name: 'Plain Words', icon: 'languages', kind: 'ai', scope: 'shared', lane: 'any', wallSafe: true, phase: 1, model: HAIKU,
    purpose: 'Rewrites anything for a non-technical reader, in English or Hindi, without changing the facts.',
    usedBy: ['intake', 'requirements', 'uxui'], tools: [], callsMonth: 1630, costPerCall: 0.6 }),
  sub({ id: 'dup-finder', name: 'Duplicate Finder', icon: 'copy-check', kind: 'ai', scope: 'shared', lane: 'any', wallSafe: true, phase: 1, model: HAIKU,
    purpose: 'Finds similar past requests, open items and features that already exist, with a similarity score and the evidence.',
    usedBy: ['intake', 'requirements'], tools: ['Search over summaries'], callsMonth: 870, costPerCall: 0.9 }),
  sub({ id: 'cost-meter', name: 'Cost Meter', icon: 'gauge', kind: 'rules', scope: 'shared', lane: 'any', wallSafe: true, phase: 1,
    purpose: 'Estimates tokens and ₹ before every job, charges the right department, and stops work at the request cap or the agent’s daily ceiling.',
    usedBy: ['intake', 'requirements', 'uxui', 'specs', 'devops', 'coding', 'testing'], tools: ['Budget ledger'], callsMonth: 3980, costPerCall: 0 }),

  // ------------------------------------------------ business lane
  sub({ id: 'brd-check', name: 'BRD Readiness Check', icon: 'list-checks', kind: 'ai', scope: 'restricted', lane: 'business', wallSafe: true, phase: 1, model: SONNET,
    purpose: 'Scores a BRD on 10 points (8 needed): users, goal, scope, Given/When/Then for every need, numbers not adjectives, data, edge cases, non-functional needs, screens changed, sign-off.',
    usedBy: ['requirements', 'uxui', 'specs'], tools: [], callsMonth: 160, costPerCall: 4 }),
  sub({ id: 'mockup-maker', name: 'Mockup Maker', icon: 'layout-template', kind: 'ai', scope: 'exclusive', lane: 'business', wallSafe: false, ownerAgentId: 'uxui', phase: 1, model: SONNET,
    purpose: 'Builds clickable HTML mockups of the key screens, including empty, error and mobile states, on a preview link.',
    usedBy: ['uxui'], tools: ['Preview links', 'Component library'], callsMonth: 140, costPerCall: 14 }),

  // ------------------------------------------------ build lane
  sub({ id: 'code-mapper', name: 'Code Map Reader', icon: 'git-fork', kind: 'tool', scope: 'restricted', lane: 'build', wallSafe: true, phase: 1,
    purpose: 'Reads the code map from Tree-sitter and SCIP: classes, calls, routes and tests for the files a job touches.',
    usedBy: ['specs', 'devops', 'coding', 'testing'], tools: ['Tree-sitter', 'SCIP indexers'], callsMonth: 3150, costPerCall: 0.1 }),
  sub({ id: 'sql-reader', name: 'SQL Reader', icon: 'table-2', kind: 'tool', scope: 'restricted', lane: 'build', wallSafe: true, phase: 1,
    purpose: 'Parses SQL with sqlglot to the column: which code reads or writes what. Runtime-built queries are marked partly known.',
    usedBy: ['specs', 'coding'], tools: ['sqlglot'], callsMonth: 940, costPerCall: 0.1 }),
  sub({ id: 'coding-engine', name: 'Coding Engine', icon: 'terminal-square', kind: 'ai', scope: 'exclusive', lane: 'build', wallSafe: false, ownerAgentId: 'coding', phase: 1, model: GEMINI,
    purpose: 'Writes whole files for one story, at most 12, with a unit test for every “done when”. Code refuses pipelines, lock files, secrets and files cut short. It has no production access and never merges.',
    usedBy: ['coding'], tools: ['File checks', 'Repository files (read), when one is connected'], callsMonth: 210, costPerCall: 22 }),
  sub({ id: 'branch-keeper', name: 'Branch Keeper', icon: 'git-branch', kind: 'tool', scope: 'exclusive', lane: 'build', wallSafe: false, ownerAgentId: 'devops', phase: 1,
    purpose: 'Creates feature/ and fix/ branches from dev, commits the spec pack into .pipeline/<key>/ and removes it in a hygiene commit before the PR.',
    usedBy: ['devops'], tools: ['CodeCommit'], callsMonth: 410, costPerCall: 0.1 }),
  sub({ id: 'scan-explainer', name: 'Scan Explainer', icon: 'scan-search', kind: 'ai', scope: 'restricted', lane: 'build', wallSafe: true, phase: 1, model: SONNET,
    purpose: 'Turns Gitleaks, Semgrep and Trivy findings into plain words, HIGH and CRITICAL first, and drafts fixes on a fix/ branch. Never approves the gate.',
    usedBy: ['devops'], tools: ['Scan reports'], callsMonth: 320, costPerCall: 3 }),
  sub({ id: 'release-scribe', name: 'Release Scribe', icon: 'scroll-text', kind: 'ai', scope: 'exclusive', lane: 'build', wallSafe: false, ownerAgentId: 'devops', phase: 1, model: GEMINI,
    purpose: 'Writes the release plan: the steps through dev, UAT and production, each with a check and an undo. Code refuses a plan without a way back, or one that says something was already done.',
    usedBy: ['devops'], tools: ['Plan checks'], callsMonth: 60, costPerCall: 1.5 }),
  sub({ id: 'rollback-keeper', name: 'Rollback Keeper', icon: 'history', kind: 'tool', scope: 'exclusive', lane: 'build', wallSafe: false, ownerAgentId: 'devops', phase: 1,
    purpose: 'Retags the running production image before every master deploy (ECR keeps 5), archives the last 10 releases, runs the rollback drill in UAT.',
    usedBy: ['devops'], tools: ['ECR', 'Archive repository'], callsMonth: 58, costPerCall: 0.1 }),
  sub({ id: 'portal-filer', name: 'IT Portal Filer', icon: 'ticket', kind: 'tool', scope: 'exclusive', lane: 'build', wallSafe: false, ownerAgentId: 'devops', phase: 1,
    purpose: 'Fills, raises (after a readback and /confirm) and tracks IT portal requests: sandboxes, environment and secret changes.',
    usedBy: ['devops'], tools: ['IT portal'], callsMonth: 12, costPerCall: 0.5 }),

  // ------------------------------------------------ test lane (lane-private: never crosses to Build)
  sub({ id: 'hidden-test-writer', name: 'Hidden Test Writer', icon: 'eye-off', kind: 'ai', scope: 'exclusive', lane: 'test', wallSafe: false, ownerAgentId: 'testing', phase: 1, model: GEMINI,
    purpose: 'Writes acceptance tests from the approved BRD before any code exists. FlightDeck’s server shows them to QA, the Head of Technology and Security only; whoever builds sees how many there are.',
    usedBy: ['testing'], tools: ['Coverage check'], callsMonth: 150, costPerCall: 9 }),
  sub({ id: 'test-runner', name: 'Test Runner', icon: 'play-circle', kind: 'tool', scope: 'restricted', lane: 'test', wallSafe: false, phase: 1,
    purpose: 'Runs unit, smoke, functional, integration, regression, load (k6) and accessibility checks, and keeps the evidence.',
    usedBy: ['testing'], tools: ['Playwright', 'k6', 'axe'], callsMonth: 1290, costPerCall: 0.4 }),
  sub({ id: 'bug-repro', name: 'Bug Reproducer', icon: 'bug', kind: 'ai', scope: 'restricted', lane: 'test', wallSafe: false, phase: 1, model: CHECKER,
    purpose: 'Reproduces every reported bug with steps, expected vs actual and evidence, before anyone spends time on a fix.',
    usedBy: ['testing'], tools: ['dev and UAT environments'], callsMonth: 88, costPerCall: 6 }),
  sub({ id: 'uat-guide', name: 'UAT Guide Writer', icon: 'book-open-check', kind: 'ai', scope: 'restricted', lane: 'test', wallSafe: true, phase: 1, model: GEMINI,
    purpose: 'Writes the plain “how to check it” guide for business users. Finished work crosses the wall to the UAT lane through Flight Control.',
    usedBy: ['testing'], tools: ['Test plan'], callsMonth: 41, costPerCall: 1.2 }),
  sub({ id: 'spec-vs-code', name: 'Spec-vs-Code Checker', icon: 'git-compare', kind: 'ai', scope: 'restricted', lane: 'test', wallSafe: false, phase: 2, model: CHECKER, status: 'planned',
    purpose: 'Compares the diff with the spec: routes, permissions and outside calls nobody asked for (backdoor check).',
    usedBy: ['security'], tools: ['Code diff', 'Spec'], callsMonth: 0, costPerCall: 7 }),

  // ------------------------------------------------ POA, FlightDeck's own (Parsing & Orchestration Agent)
  sub({ id: 'poa-parsers', name: 'File Reader', icon: 'file-search', kind: 'tool', scope: 'exclusive', lane: 'platform', wallSafe: false, ownerAgentId: 'poa', phase: 1,
    purpose: 'Reads the words out of PDF, Word, PowerPoint, Excel, CSV, text, JSON and web files, and hides personal details before anyone else sees them. Plain code.',
    usedBy: ['poa'], tools: ['File readers', 'Personal-detail filter'], callsMonth: 220, costPerCall: 0 }),
  sub({ id: 'poa-liaison', name: 'Clarifier', icon: 'messages-square', kind: 'ai', scope: 'exclusive', lane: 'platform', wallSafe: true, ownerAgentId: 'poa', phase: 1, model: GEMINI,
    purpose: 'Asks the person only what the BRD cannot be written without, at most three rounds. What is still open after that is written down as an assumption.',
    usedBy: ['poa'], tools: ['Questions in FlightDeck', 'Questions in Jira'], callsMonth: 140, costPerCall: 0.4 }),
  sub({ id: 'poa-analyst', name: 'Requirement Analyst', icon: 'list-checks', kind: 'ai', scope: 'exclusive', lane: 'platform', wallSafe: false, ownerAgentId: 'poa', phase: 1, model: GEMINI,
    purpose: 'Requirements with acceptance criteria, rules, edge cases and the person’s own words. Code refuses a quote that is not in the request.',
    usedBy: ['poa'], tools: ['Quote check', 'Given-When-Then check'], callsMonth: 64, costPerCall: 6 }),
  sub({ id: 'poa-gap', name: 'Gap Analyst', icon: 'git-compare', kind: 'ai', scope: 'exclusive', lane: 'platform', wallSafe: false, ownerAgentId: 'poa', phase: 1, model: GEMINI,
    purpose: 'Marks each requirement as there, partly there, new or unknown, from what project memory says. Without an answer from memory it says unknown.',
    usedBy: ['poa'], tools: ['Project memory'], callsMonth: 58, costPerCall: 5 }),
  sub({ id: 'poa-mockup', name: 'Mockup Drawer', icon: 'layout-template', kind: 'ai', scope: 'exclusive', lane: 'platform', wallSafe: false, ownerAgentId: 'poa', phase: 1, model: GEMINI,
    purpose: 'Draws the screens that are new or change as one web page, shown with scripts and outside links switched off.',
    usedBy: ['poa'], tools: ['Page cleaner'], callsMonth: 41, costPerCall: 2 }),
  sub({ id: 'poa-planner', name: 'Story Splitter', icon: 'route', kind: 'ai', scope: 'exclusive', lane: 'platform', wallSafe: false, ownerAgentId: 'poa', phase: 1, model: GEMINI,
    purpose: 'Splits the approved documents into stories. Code refuses a plan that leaves a must-have requirement out or has stories waiting for each other in a circle.',
    usedBy: ['poa'], tools: ['Coverage check', 'Order check'], callsMonth: 41, costPerCall: 7 }),
  sub({ id: 'poa-jira', name: 'Jira Link', icon: 'waypoints', kind: 'rules', scope: 'exclusive', lane: 'platform', wallSafe: true, ownerAgentId: 'poa', phase: 1,
    purpose: 'Keeps each live request, its documents, questions and stories the same here and in Jira, both ways. A move that breaks the rules is put back with the reason. Plain code.',
    usedBy: ['poa'], tools: ['Jira API', 'Approval rules'], callsMonth: 120, costPerCall: 0 }),

  // ------------------------------------------------ The Architecture agent, FlightDeck's own
  sub({ id: 'arch-interviewer', name: 'Decision Interviewer', icon: 'messages-square', kind: 'ai', scope: 'exclusive', lane: 'build', wallSafe: false, ownerAgentId: 'architecture', phase: 1, model: GEMINI,
    purpose: 'Settles what the BRD and TLE’s standards already answer, asks people about the rest with a recommendation first, and reads every decision back.',
    usedBy: ['architecture'], tools: ['Decision list', 'Readback'], callsMonth: 18, costPerCall: 9 }),
  sub({ id: 'arch-standards', name: 'Standards Checker', icon: 'shield-check', kind: 'rules', scope: 'exclusive', lane: 'build', wallSafe: true, ownerAgentId: 'architecture', phase: 1,
    purpose: 'Refuses a document that skips a standard, or has an exception without a reason. It has the wording of 38 of the 62 standards and says so in every document. Plain code.',
    usedBy: ['architecture'], tools: ['Standards list'], callsMonth: 6, costPerCall: 0 }),
  sub({ id: 'arch-writer', name: 'Architecture Writer', icon: 'scroll-text', kind: 'ai', scope: 'exclusive', lane: 'build', wallSafe: false, ownerAgentId: 'architecture', phase: 1, model: GEMINI,
    purpose: 'Writes the 19-section document with diagrams, a part at a time, only after a person confirms the readback.',
    usedBy: ['architecture'], tools: ['Section checks', 'Diagram check'], callsMonth: 6, costPerCall: 45 }),

  // ------------------------------------------------ built by the team: Repo Agent Relay
  sub({ id: 'ctx-reader', name: 'Repo Reader', icon: 'folder-search', kind: 'tool', scope: 'exclusive', lane: 'platform', wallSafe: true, ownerAgentId: 'context-agent', phase: 1,
    purpose: 'Reads repo structure and files with GetFolder and GetFile only. PutFile, GitPush and CreateCommit are not in its IAM policy.',
    usedBy: ['context-agent'], tools: ['CodeCommit (read-only role)'], callsMonth: 48, costPerCall: 0 }),
  sub({ id: 'ctx-schematic', name: 'Schematic Writer', icon: 'scroll-text', kind: 'ai', scope: 'exclusive', lane: 'platform', wallSafe: false, ownerAgentId: 'context-agent', phase: 1, model: HAIKU,
    purpose: 'Summarises the repo into repo-context.md: architecture, conventions and gotchas. FlightDeck treats it as a proposed summary, never as fact.',
    usedBy: ['context-agent'], tools: ['OpenWebUI LLM'], callsMonth: 48, costPerCall: 2.5 }),
  sub({ id: 'ctx-uploader', name: 'Knowledge Uploader', icon: 'upload', kind: 'tool', scope: 'exclusive', lane: 'platform', wallSafe: true, ownerAgentId: 'context-agent', phase: 1,
    purpose: 'Uploads or replaces the one schematic file in that repo’s OpenWebUI Knowledge collection.',
    usedBy: ['context-agent'], tools: ['OpenWebUI Knowledge API'], callsMonth: 48, costPerCall: 0 }),
  sub({ id: 'build-sandbox', name: 'Sandbox Runner', icon: 'play-circle', kind: 'tool', scope: 'exclusive', lane: 'build', wallSafe: false, ownerAgentId: 'coding', phase: 1, status: 'draft',
    purpose: 'Build Agent design: runs the repo’s own lint, unit tests and build in a throwaway sandbox from the agent’s branch; failures loop back, bounded.',
    usedBy: ['coding'], tools: ['Throwaway sandbox'], callsMonth: 0, costPerCall: 0.5 }),
  sub({ id: 'build-selfdiff', name: 'Self-diff Check', icon: 'git-compare', kind: 'ai', scope: 'exclusive', lane: 'build', wallSafe: false, ownerAgentId: 'coding', phase: 1, status: 'draft', model: HAIKU,
    purpose: 'Build Agent design: compares the change with the repo’s conventions before the pull request, and writes the summary for the human reviewer.',
    usedBy: ['coding'], tools: ['Repo schematic'], callsMonth: 0, costPerCall: 1 }),
];
