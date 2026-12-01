import type { ModelChoice, Subagent } from '../domain/types';

const HAIKU: ModelChoice = { provider: 'bedrock-india', model: 'Claude Haiku 5.5', tier: 'fast' };
const SONNET: ModelChoice = { provider: 'bedrock-india', model: 'Claude Sonnet 5.5', tier: 'balanced' };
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
  sub({ id: 'coding-engine', name: 'Coding Engine', icon: 'terminal-square', kind: 'tool', scope: 'exclusive', lane: 'build', wallSafe: false, ownerAgentId: 'coding', phase: 1, model: SONNET,
    purpose: 'Runs Aider or Claude Code unattended in a short-lived Fargate workspace with only the story branch checked out. No production access; wiped when the job ends.',
    usedBy: ['coding'], tools: ['Aider or Claude Code', 'Story branch only', 'Package mirror only'], callsMonth: 210, costPerCall: 22 }),
  sub({ id: 'branch-keeper', name: 'Branch Keeper', icon: 'git-branch', kind: 'tool', scope: 'exclusive', lane: 'build', wallSafe: false, ownerAgentId: 'devops', phase: 1,
    purpose: 'Creates feature/ and fix/ branches from dev, commits the spec pack into .pipeline/<key>/ and removes it in a hygiene commit before the PR.',
    usedBy: ['devops'], tools: ['CodeCommit'], callsMonth: 410, costPerCall: 0.1 }),
  sub({ id: 'scan-explainer', name: 'Scan Explainer', icon: 'scan-search', kind: 'ai', scope: 'restricted', lane: 'build', wallSafe: true, phase: 1, model: SONNET,
    purpose: 'Turns Gitleaks, Semgrep and Trivy findings into plain words, HIGH and CRITICAL first, and drafts fixes on a fix/ branch. Never approves the gate.',
    usedBy: ['devops'], tools: ['Scan reports'], callsMonth: 320, costPerCall: 3 }),
  sub({ id: 'release-scribe', name: 'Release Scribe', icon: 'scroll-text', kind: 'ai', scope: 'exclusive', lane: 'build', wallSafe: false, ownerAgentId: 'devops', phase: 1, model: HAIKU,
    purpose: 'Writes the release ledger row (keys, commit, image digest, migration, flags) and the release notes.',
    usedBy: ['devops'], tools: ['Release ledger'], callsMonth: 60, costPerCall: 1.5 }),
  sub({ id: 'rollback-keeper', name: 'Rollback Keeper', icon: 'history', kind: 'tool', scope: 'exclusive', lane: 'build', wallSafe: false, ownerAgentId: 'devops', phase: 1,
    purpose: 'Retags the running production image before every master deploy (ECR keeps 5), archives the last 10 releases, runs the rollback drill in UAT.',
    usedBy: ['devops'], tools: ['ECR', 'Archive repository'], callsMonth: 58, costPerCall: 0.1 }),
  sub({ id: 'portal-filer', name: 'IT Portal Filer', icon: 'ticket', kind: 'tool', scope: 'exclusive', lane: 'build', wallSafe: false, ownerAgentId: 'devops', phase: 1,
    purpose: 'Fills, raises (after a readback and /confirm) and tracks IT portal requests: sandboxes, environment and secret changes.',
    usedBy: ['devops'], tools: ['IT portal'], callsMonth: 12, costPerCall: 0.5 }),

  // ------------------------------------------------ test lane (lane-private: never crosses to Build)
  sub({ id: 'hidden-test-writer', name: 'Hidden Test Writer', icon: 'eye-off', kind: 'ai', scope: 'exclusive', lane: 'test', wallSafe: false, ownerAgentId: 'testing', phase: 1, model: CHECKER,
    purpose: 'Writes acceptance tests from the approved BRD before any code exists. They live in tests/acceptance/, owned by QA; builders never see them.',
    usedBy: ['testing'], tools: ['tests/acceptance (CODEOWNERS: QA)'], callsMonth: 150, costPerCall: 9 }),
  sub({ id: 'test-runner', name: 'Test Runner', icon: 'play-circle', kind: 'tool', scope: 'restricted', lane: 'test', wallSafe: false, phase: 1,
    purpose: 'Runs unit, smoke, functional, integration, regression, load (k6) and accessibility checks, and keeps the evidence.',
    usedBy: ['testing'], tools: ['Playwright', 'k6', 'axe'], callsMonth: 1290, costPerCall: 0.4 }),
  sub({ id: 'bug-repro', name: 'Bug Reproducer', icon: 'bug', kind: 'ai', scope: 'restricted', lane: 'test', wallSafe: false, phase: 1, model: CHECKER,
    purpose: 'Reproduces every reported bug with steps, expected vs actual and evidence, before anyone spends time on a fix.',
    usedBy: ['testing'], tools: ['dev and UAT environments'], callsMonth: 88, costPerCall: 6 }),
  sub({ id: 'uat-guide', name: 'UAT Guide Writer', icon: 'book-open-check', kind: 'ai', scope: 'restricted', lane: 'test', wallSafe: true, phase: 1, model: HAIKU,
    purpose: 'Writes the plain “how to check it” guide for business users. Finished work crosses the wall to the UAT lane through Flight Control.',
    usedBy: ['testing'], tools: [], callsMonth: 41, costPerCall: 1.2 }),
  sub({ id: 'spec-vs-code', name: 'Spec-vs-Code Checker', icon: 'git-compare', kind: 'ai', scope: 'restricted', lane: 'test', wallSafe: false, phase: 2, model: CHECKER, status: 'planned',
    purpose: 'Compares the diff with the spec: routes, permissions and outside calls nobody asked for (backdoor check).',
    usedBy: ['security'], tools: ['Code diff', 'Spec'], callsMonth: 0, costPerCall: 7 }),

  // ------------------------------------------------ built by the team: POA (Parsing & Orchestration Agent)
  sub({ id: 'poa-parsers', name: 'Format Parsers', icon: 'file-search', kind: 'ai', scope: 'exclusive', lane: 'platform', wallSafe: false, ownerAgentId: 'poa', phase: 1, model: HAIKU,
    purpose: 'One parser per format (BRD, PDF, DOCX, transcripts, e-mail, sheets, JSON, images) turns files into anchored segments; the parse verifier checks coverage, fidelity and injection.',
    usedBy: ['poa'], tools: ['Parse verifier'], callsMonth: 220, costPerCall: 1.1 }),
  sub({ id: 'poa-analyst', name: 'Requirement Analyst', icon: 'list-checks', kind: 'ai', scope: 'exclusive', lane: 'platform', wallSafe: false, ownerAgentId: 'poa', phase: 1, model: SONNET,
    purpose: 'Requirements with acceptance criteria, rules, edge cases and verbatim source quotes. Stops at Gate A on contradictions or missing information.',
    usedBy: ['poa'], tools: ['Quote verifier', 'Coverage check'], callsMonth: 64, costPerCall: 6 }),
  sub({ id: 'poa-gap', name: 'Gap & Impact Analyst', icon: 'git-compare', kind: 'ai', scope: 'exclusive', lane: 'platform', wallSafe: false, ownerAgentId: 'poa', phase: 1, model: SONNET,
    purpose: 'Classifies each requirement against the code as EXISTING, REUSE, EXTEND, NEW, CONFLICT or UNKNOWN, with file:line@revision evidence that must resolve.',
    usedBy: ['poa'], tools: ['Project scanner (read-only)', 'Evidence validator'], callsMonth: 58, costPerCall: 5 }),
  sub({ id: 'poa-planner', name: 'Planner', icon: 'route', kind: 'ai', scope: 'exclusive', lane: 'platform', wallSafe: false, ownerAgentId: 'poa', phase: 1, model: SONNET,
    purpose: 'Solution design and a task graph. The DAG validator rejects cycles and missing coverage; a design task must come before any UI build.',
    usedBy: ['poa'], tools: ['DAG validator', 'Design-phase rules'], callsMonth: 41, costPerCall: 7 }),
  sub({ id: 'poa-router', name: 'Agent Router', icon: 'waypoints', kind: 'rules', scope: 'exclusive', lane: 'platform', wallSafe: true, ownerAgentId: 'poa', phase: 1,
    purpose: 'Picks the agent for each task by capability, measured reliability, cost and latency, from the agents registered with manifests.',
    usedBy: ['poa'], tools: ['Agent manifests', 'Policy engine'], callsMonth: 120, costPerCall: 0 }),
  sub({ id: 'poa-verifier', name: 'Task Verifier (V1–V4)', icon: 'file-check-2', kind: 'rules', scope: 'exclusive', lane: 'platform', wallSafe: false, ownerAgentId: 'poa', phase: 1,
    purpose: 'V1 runs the tests and compares the real diff with the claimed one; V2 checks evidence per criterion; V3 an independent model review; V4 a person. (POA calls these L1–L4.)',
    usedBy: ['poa'], tools: ['Isolated git worktrees', 'Test runner'], callsMonth: 96, costPerCall: 2 }),
  sub({ id: 'poa-liaison', name: 'Requester Liaison', icon: 'messages-square', kind: 'ai', scope: 'exclusive', lane: 'platform', wallSafe: true, ownerAgentId: 'poa', phase: 1, model: HAIKU,
    purpose: 'Turns waiting points into typed questions for requesters and other teams’ apps, reads answers, and sends signed webhooks (HMAC-SHA256).',
    usedBy: ['poa'], tools: ['Requester API /v1', 'Webhook dispatcher'], callsMonth: 140, costPerCall: 0.4 }),

  // ------------------------------------------------ built by the team: Architecture Agent
  sub({ id: 'arch-interviewer', name: 'Decision Interviewer', icon: 'messages-square', kind: 'ai', scope: 'exclusive', lane: 'build', wallSafe: false, ownerAgentId: 'architecture', phase: 1, model: SONNET,
    purpose: 'Triages 28 catalogue decisions, then asks 3–5 rounds of multiple-choice questions, recommended option first with a reason from this project.',
    usedBy: ['architecture'], tools: ['ask_questions', 'Decision catalogue'], callsMonth: 18, costPerCall: 9 }),
  sub({ id: 'arch-standards', name: 'Standards Checker', icon: 'shield-check', kind: 'rules', scope: 'exclusive', lane: 'build', wallSafe: true, ownerAgentId: 'architecture', phase: 1,
    purpose: 'Refuses a document whose §18 table misses any of the 62 mandatory standards, or has an exception without a reason and an approver. Plain code.',
    usedBy: ['architecture'], tools: ['check_compliance()'], callsMonth: 6, costPerCall: 0 }),
  sub({ id: 'arch-writer', name: 'Architecture Writer', icon: 'scroll-text', kind: 'ai', scope: 'exclusive', lane: 'build', wallSafe: false, ownerAgentId: 'architecture', phase: 1, model: SONNET,
    purpose: 'Writes the 19-section document with Mermaid diagrams, only after a confirmed readback (write_architecture_doc is refused until then).',
    usedBy: ['architecture'], tools: ['write_architecture_doc'], callsMonth: 6, costPerCall: 45 }),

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
