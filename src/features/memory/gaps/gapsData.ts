/**
 * Decisions and gaps for the memory design. Data only, so wording can change in one place.
 * Sources: "Project knowledge graph architecture" (open questions), the Blueprint v4 and the
 * jury response; the gaps are the ones FlightDeck fills.
 */

export interface OpenDecision {
  question: string;
  why: string;
  meanwhile: string;
}

export const OPEN_DECISIONS: OpenDecision[] = [
  {
    question: 'Security sign-off for the AI API',
    why: 'Snippets of code leave TLE’s AWS account. Confirm the provider doesn’t train on our data, how long it keeps requests, and where it processes them.',
    meanwhile: 'The indexer runs without the AI step. Facts don’t need it; only summaries, features and business rules wait.',
  },
  {
    question: 'Does the AI API offer embeddings?',
    why: 'Search over summaries and spec sections works best with embeddings.',
    meanwhile: 'PostgreSQL full-text search. It handles exact names well, which is most of what agents ask.',
  },
  {
    question: 'Which tables get cards first, and who writes them?',
    why: 'Cards are where units, timezones and status meanings live.',
    meanwhile: 'The 20 to 30 tables most written by code, ranked by the code-to-database map. Agents draft, tech leads approve.',
  },
  {
    question: 'Language and framework of each project',
    why: 'It decides which parser and route extractor the indexer uses.',
    meanwhile: 'SCIP indexers where they exist, Tree-sitter otherwise. Python for the indexer itself.',
  },
];

export interface Gap {
  id: string;
  title: string;
  body: string;
}

export const GAPS: Gap[] = [
  {
    id: 'walls',
    title: 'Walls apply to the graph too',
    body: 'Hidden acceptance tests carry a suite tag. The gateway filters them out for the build lane, so they never reach the Coding agent’s context pack, while QA’s agents see them all.',
  },
  {
    id: 'provider',
    title: 'Two documents, two model providers',
    body: 'The Blueprint runs models on Bedrock inside TLE’s AWS account; the graph design calls a third-party AI API through ask_ai(). FlightDeck keeps the one ask_ai() adapter: anything with code or personal data goes to Bedrock in India, and the third-party API gets only code-free, redacted text until Security signs it off.',
  },
  {
    id: 'money',
    title: 'Who pays for the graph’s AI',
    body: 'Summaries and proposals are charged to the Technology platform budget line, with a monthly cap, and rewritten only when a file’s commit changes.',
  },
  {
    id: 'departments',
    title: 'Beyond code',
    body: 'In Phase 3 the graph grows domain nodes for other departments (University, Course, Checklist, DocumentType), so the Document Checker reads a university’s checklist the way the Coding agent reads a table card.',
  },
];

/** How we know the graph works: context packs scored against what real commits touched. */
export const RECALL = { measured: 0.84, target: 0.8, requests: 25 };

/** The second memory design on the team: the Context Agent from the Repo Agent Relay page. */
export const CONTEXT_AGENT = {
  title: 'A second memory design: the Context Agent',
  source: 'From the team’s Repo Agent Relay page (Context Agent: code built, not deployed yet)',
  what: 'On every CodeCommit push, EventBridge starts a read-only Lambda (GetFolder and GetFile only). It asks the model to summarise the repo and writes one schematic file, repo-context.md, into OpenWebUI’s Knowledge store.',
  graph: 'Project graph: many small facts, each with a source, a commit and a status. Answers exact questions (“what else writes this column?”), applies the walls, and says how fresh every answer is.',
  summary: 'Context Agent: one readable summary per repo. Quick to build and easy for people and chat assistants to read, but written by AI, so it is a proposal, not a fact.',
  fit: 'FlightDeck’s recommendation: one memory gateway. The graph is the source of truth agents act on; repo-context.md is a proposed, human-readable overview stamped with the commit it was built from, refreshed by the same push event, and kept out of the fence check. Still to confirm: where OpenWebUI runs and which model writes the summary.',
  status: 'Recommended · team to confirm',
};
