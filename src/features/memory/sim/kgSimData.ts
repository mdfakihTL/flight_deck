/**
 * The graph-update simulator, ported from "Project knowledge graph architecture" (30 Nov 2026).
 * Text is kept as written there. Only the schema snapshot dates are moved onto the demo's
 * timeline (17 → 18 Jan) so they match the rest of FlightDeck.
 */

export type SimKind = 'source' | 'event' | 'extract' | 'db' | 'ai' | 'store' | 'agent';

export interface SimNodeInfo {
  k: SimKind;
  kl: string;
  name: string;
  short: string;
  text: string;
  list: string[];
  svc: string;
  chg?: string;
  isNew?: boolean;
}

export interface SimStage {
  title: string;
  note: string;
  ids: string[];
}

export type SimStatus = 'synced' | 'behind' | 'indexing' | 'failing' | 'failed';

export interface HudState {
  latest: string;
  indexed: string;
  status: SimStatus;
  nodes: number;
  edges: number;
  schema: string;
  drift: number;
  dlq: number;
}

export interface HudDelta {
  latest?: string;
  indexed?: string;
  status?: SimStatus;
  /** nodes added */
  dn?: number;
  /** edges added */
  de?: number;
  schema?: string;
  drift?: number;
  dlq?: number;
}

/** [node id, caption, HUD change, failing?] */
export type SimStep = [string, string, HudDelta, boolean?];

export type PathKey = 'merge' | 'schema' | 'docs' | 'fail';

export interface SimPath {
  label: string;
  /** Colour of the token and trail (a FlightDeck token). */
  color: string;
  steps: SimStep[];
}

export const KIND_COLOR: Record<SimKind, string> = {
  source: 'var(--faint)',
  event: 'var(--uat)',
  extract: 'var(--business)',
  db: 'var(--test)',
  ai: 'var(--memory)',
  store: 'var(--platform)',
  agent: 'var(--fc)',
};

export const KIND_LABEL: Record<SimKind, string> = {
  source: 'Source',
  event: 'Events and jobs',
  extract: 'Code and document facts',
  db: 'Database facts',
  ai: 'AI, proposed until checked',
  store: 'Storage',
  agent: 'Agent access',
};

export const STAGES: SimStage[] = [
  { title: 'Something changes', note: 'Code, database structure or documents. Code announces its own changes; the database and documents are checked every night. Each is read from its source, never from an event payload.', ids: ['codecommit', 'schemas', 'docs'] },
  { title: 'Pick it up', note: 'A step in your CI/CD pipeline, or a nightly job, starts the indexer. It works out exactly what changed since the last good index.', ids: ['eventbridge', 'queue', 'diff'] },
  { title: 'Extract the facts', note: 'No generative AI here. Parsers, the database itself and the docs indexer say what exists and how it connects.', ids: ['code', 'sqlmap', 'catalog', 'cards', 'docindex'] },
  { title: 'Add meaning', note: 'AI explains what the code is for. Every claim cites evidence and stays proposed until checked.', ids: ['context', 'bedrock'] },
  { title: 'Reconcile and store', note: 'Only the affected part of the graph changes. Facts are stored first, AI proposals after and separately, and the new commit is recorded last.', ids: ['reconcile', 'graph', 'postgres'] },
  { title: 'Serve the agents', note: 'One door, with freshness on every answer. The fence is checked against the catalog.', ids: ['gateway', 'pack', 'fence', 'agents'] },
];

export const N: Record<string, SimNodeInfo> = {
  codecommit: {
    k: 'source', kl: 'Source of truth', name: 'CodeCommit repositories', short: 'dev, uat and master branches of every project repo.',
    text: 'The code is the source of truth; the graph is only a picture of it. Each picture is stamped with the repo, branch and commit it was built from.',
    list: ['dev, uat and master are indexed as separate snapshots. Agents use dev by default, since story branches start there.', 'feature/ and fix/ branches aren’t indexed. The Coding agent reads its own branch directly for anything newer.', 'Source is read through a read-only role, never taken from the event payload.'],
    svc: 'AWS CodeCommit (in place)', chg: 'Was GitHub with one protected main branch.',
  },
  schemas: {
    k: 'source', kl: 'Source of truth', name: 'Database schemas', short: 'Structure of the dev, uat and production databases. Never rows.',
    text: 'The database is half of what the Coding agent needs to know, and it can’t see it from a checked-out branch. A database doesn’t announce changes, so the nightly schedule comes to it and reads its structure.',
    list: ['Read by the worker after the nightly schedule fires; the database never pushes anything.', 'A role that can read the catalog only (information_schema, pg_catalog), never table data.', 'dev, uat and production are all read, so drift between them shows up.', 'No student or personal data is ever read or indexed (DPDP).'],
    svc: 'Read-only catalog role per database; credentials in the approved secrets store', chg: 'New. The draft only knew tables it found in code.', isNew: true,
  },
  docs: {
    k: 'source', kl: 'Source of truth', name: 'Docs, TDRF and JIRA', short: 'Specs, decisions, past requests and bugs.',
    text: 'Meaning the code can’t give: why a feature exists, what was decided, what broke before. Checked every night, then indexed like code: detected, split, linked and stored before any agent uses it.',
    list: ['BRDs, PRDs, tech specs and decision records.', 'TDRF items and JIRA stories, linked to the code they changed.', 'Each document stamped with its version and date.', 'Read by the worker after the nightly schedule fires, then handed to the docs indexer.'],
    svc: 'Documents in S3 or your document store; TDRF and JIRA through their APIs',
  },
  docindex: {
    k: 'extract', kl: 'Document facts', name: 'Docs indexer', short: 'Splits documents and links them to code and tickets.',
    text: 'Turns each changed document into sections the graph and search can use, and links each section to what it is about.',
    list: ['Splits each document into sections by heading, keeping its version and date.', 'Links sections to the TDRF item, JIRA story, files and tables they name, by key or exact name, not by guess.', 'Embeds each section for search; an older version is retired, not kept alongside.', 'Never indexes personal data, secrets or secret.yml.'],
    svc: 'Indexer job; embeddings from your AI API, if it offers them, stored in pgvector. Without embeddings, PostgreSQL full-text search works as a start', chg: 'New. In the earlier version documents went straight to the analyzer with no indexing step.', isNew: true,
  },
  eventbridge: {
    k: 'event', kl: 'Trigger', name: 'CI step and nightly job', short: 'Runs the indexer after a merge, and every night.',
    text: 'No new event service is needed. Your CI/CD pipeline already knows when code merges, so one extra step at the end starts the indexer. A nightly job covers what doesn’t announce itself: database structure and documents.',
    list: ['After every merge to dev, uat or master: one new step in the existing pipeline passes the old and new commit.', '02:00 every night: a Kubernetes CronJob on the existing EKS cluster runs the schema and document scans, plus a full code check.', 'Nothing is parsed here; it only starts the indexer job.'],
    svc: 'Existing CI/CD pipeline (one new step) and a CronJob on the existing EKS cluster', chg: 'Replaces EventBridge. The pipeline already sees every merge.',
  },
  queue: {
    k: 'event', kl: 'Job', name: 'Indexer job', short: 'One update at a time per repo and branch, with retries.',
    text: 'The indexer runs as a short job on the cluster you already have. A lock in the database makes sure two merges to the same branch never update the graph at the same time.',
    list: ['A database lock per repo and branch: a second job waits for the first.', 'Safe to repeat: repo, branch and commit for code; database and snapshot time for schemas; document and version for docs. A repeated run changes nothing.', 'Retried twice. If it still fails, the job is marked failed, the pipeline owner is told on Google Chat, and the last good graph stays.'],
    svc: 'Kubernetes Job on the existing EKS cluster; the lock and job log live in PostgreSQL', chg: 'Replaces SQS and Fargate. For one project, a lock and the cluster you have are enough.',
  },
  diff: {
    k: 'event', kl: 'Change detection', name: 'What changed', short: 'Which files, and which tables, actually changed.',
    text: 'Compares the last indexed state with the new one, so only the affected part of the graph is rebuilt.',
    list: ['Code: files added, modified, deleted and renamed between the two commits.', 'Schema: tables, columns, keys and indexes added, dropped or changed.', 'Docs: documents whose version changed since the last scan.', 'If the base commit is missing, a full rescan of that repo.', 'Generated, vendor and build folders are skipped.'],
    svc: 'git diff in the worker; schema diff against the last catalog snapshot',
  },
  code: {
    k: 'extract', kl: 'Code facts', name: 'Code extractors', short: 'Classes, functions, calls, imports, routes and tests.',
    text: 'Parsers turn source into facts that are true by construction: this route is handled by this method, this function calls that one.',
    list: ['SCIP indexers where the language has one, for precise references; Tree-sitter otherwise.', 'A route extractor per framework links each endpoint to its handler.', 'Test files are linked to the functions they cover.', 'Every fact carries file, line, commit and extractor version.'],
    svc: 'SCIP indexers or Tree-sitter, run in the worker',
  },
  sqlmap: {
    k: 'db', kl: 'Database facts', name: 'Code-to-database map', short: 'Which code reads or writes which table and column.',
    text: 'The edge that prevents most wrong code: before changing a column, the agent sees everything else that writes it.',
    list: ['ORM models mapped to their tables.', 'Raw SQL parsed to each table and column, marked read or write.', 'Queries built at runtime marked partly known rather than guessed.'],
    svc: 'sqlglot for SQL; ORM model parsers per framework', chg: 'New. The draft had READS_FROM only, at table level.', isNew: true,
  },
  catalog: {
    k: 'db', kl: 'Database facts', name: 'Database catalog', short: 'Tables, columns, keys, indexes, enums, views and triggers.',
    text: 'The real structure of each database, as the database itself reports it.',
    list: ['Types, nullability, defaults, primary and foreign keys, unique constraints and indexes.', 'Relationships that exist but aren’t declared, such as a lead_id with no foreign key, stored as inferred with a confidence.', 'A drift report for anything that differs between dev, uat and production.', 'The list of real tables and columns the fence check uses.'],
    svc: 'Nightly introspection job per database', chg: 'New.', isNew: true,
  },
  cards: {
    k: 'db', kl: 'Database meaning', name: 'Table cards', short: 'What each core table means, approved by people.',
    text: 'The things no schema says: units, timezones, what each status value means, columns never to write directly. Agents get these wrong without help.',
    list: ['One short card for each of the 20 to 30 most-used tables.', 'Agents may draft a card; a tech lead approves it before agents rely on it.', 'A schema change to a carded table flags its card for review.'],
    svc: 'Versioned YAML in the knowledge base', chg: 'New.', isNew: true,
  },
  context: {
    k: 'ai', kl: 'AI input', name: 'Context builder', short: 'The existing graph around a change, plus related docs.',
    text: 'Before the model explains new code, it gets what already exists around it, so the change is understood against the project, not in isolation.',
    list: ['Nearby modules, endpoints, tables and their cards.', 'Related docs and past decisions.', 'Scoped to one project and its permissions.'],
    svc: 'Queries the graph and pgvector',
  },
  bedrock: {
    k: 'ai', kl: 'AI, proposed until checked', name: 'LLM analyzer', short: 'Summaries, features and business rules, with evidence.',
    text: 'Your AI API adds meaning: what a module is for, which feature it belongs to, which business rules it enforces. It never adds code or database facts; those come only from parsers and the catalog.',
    list: ['Every call goes through one function, ask_ai(). Changing provider means changing one place.', 'Only the small piece of code needed is sent. Secrets, secret.yml and personal data are filtered out first.', 'Answers come back as JSON and are saved as proposed, with the file, symbol or table they cite.', 'Summaries are rewritten only when the file’s commit changes, which keeps the bill down.'],
    svc: 'Your third-party AI API; key kept in the secrets store. Needs security sign-off, because code snippets leave TLE’s AWS account', chg: 'Was Bedrock. Uses the AI API you already have, behind one adapter function.',
  },
  reconcile: {
    k: 'store', kl: 'Quality gate', name: 'Reconciler', short: 'Updates only the affected part, with no duplicates.',
    text: 'Every entity has a stable ID, so LeadReminderService is the same node after every merge. Changed facts are updated, missing ones retired, nothing duplicated.',
    list: ['IDs built from project, repo and symbol or table identity.', 'All changes for one job in one transaction.', 'A node or edge is retired only when confirmed absent in the new commit or schema.', 'Consistency checks run before the new commit is recorded as indexed.'],
    svc: 'Part of the worker',
  },
  graph: {
    k: 'store', kl: 'Storage', name: 'Project graph', short: 'Two tables: everything that exists, and how it connects.',
    text: 'The connected picture of each project, kept as two plain tables in PostgreSQL: kg_nodes and kg_edges. The Graph structure section below lists every node and edge type, so every agent reads it the same way.',
    list: ['Nodes: Project, Repo, Component, Module, File, Symbol, Endpoint, Query, Table, Column, Test, Feature, BusinessRule, DocSection.', 'Edges: CONTAINS, DEFINES, CALLS, HANDLED_BY, CALLS_ENDPOINT, RUNS, READS, WRITES, FK_TO, INFERRED_LINK, TESTED_BY, PART_OF_FEATURE, ENFORCES, DESCRIBES.', 'Every row keeps its source, commit and status: fact, inferred or proposed.', 'Move to Neo4j or Neptune later only if graph queries get slow. The IDs and types stay the same.'],
    svc: 'PostgreSQL, the same database as the sync state', chg: 'Was Neo4j. One database to run, back up and pay for.',
  },
  postgres: {
    k: 'store', kl: 'Storage', name: 'Sync state and search', short: 'Commits, jobs, audit history and search, in the same database.',
    text: 'The bookkeeping that tells agents how fresh the graph is, plus search over summaries and docs. Same PostgreSQL database as the graph, separate tables.',
    list: ['sync_state: last indexed commit and latest commit seen, per repo and branch.', 'sync_jobs, audit_log: every run, retry and error.', 'schema_snapshots and table_cards.', 'embeddings: summaries and document sections, each with its source version.'],
    svc: 'One Amazon RDS for PostgreSQL database with pgvector, with automatic backups on',
  },
  gateway: {
    k: 'agent', kl: 'Agent access', name: 'Memory gateway', short: 'The one door agents use, with freshness on every answer.',
    text: 'Agents never query the tables directly. The gateway picks the project and branch, checks permissions and returns the answer with the commit it reflects.',
    list: ['Every answer carries the indexed commit and whether the repo is ahead of it.', 'Ignores retired rows, and labels proposed ones, so agents can’t mistake a guess for a fact.', 'Live lookups for the Coding agent as MCP tools: get_table, who_writes, endpoint_impl, callers_of, tests_for, similar_feature.'],
    svc: 'A small API service on the existing EKS cluster; an MCP server for the coding engine',
  },
  pack: {
    k: 'agent', kl: 'Agent access', name: 'Context pack builder', short: 'Writes context.md into the spec pack for each story.',
    text: 'Starts from the endpoints and tables the spec names and walks two steps out. The result is small enough to read and covers what the change touches.',
    list: ['Files to edit and the call chain through them.', 'DDL and table cards for the tables involved, and only those.', 'Other code that writes the same columns: the blast radius.', 'Tests to keep green, and one or two similar features to copy the style of.'],
    svc: 'Runs when the AWS DevOps agent prepares the branch (blueprint step 7)', chg: 'New. Produces the .pipeline/<key>/context.md the blueprint expects.', isNew: true,
  },
  fence: {
    k: 'agent', kl: 'Check', name: 'Fence check', short: 'No new tables or columns, checked by code.',
    text: 'Because the catalog knows every real table and column, the fence stops being a promise and becomes a check.',
    list: ['Every table and column a spec names must exist in the catalog.', 'Any CREATE or ALTER in a diff fails the check.', 'A failure becomes Needs architect, for a person to decide.'],
    svc: 'A rule in Flight Control, run on the spec and on every pull request', chg: 'New.', isNew: true,
  },
  agents: {
    k: 'agent', kl: 'Agent access', name: 'Flight Control and agents', short: 'Rules route the work; the seven agents read through the gateway.',
    text: 'Routing stays plain software with fixed rules, as in the blueprint. Agents get context from the gateway, never from copies of their own.',
    list: ['Every request names the project and branch.', 'Readbacks name the graph commit they used; if it moves mid-task, Flight Control asks for a re-check.', 'A graph that’s behind is reported, never treated as current.'],
    svc: 'AWS Step Functions for Flight Control; agents on ECS Fargate or Lambda', chg: 'Was LangGraph as the orchestrator. Agents may use any framework inside; routing stays rules.',
  },
};

export const PATHS: Record<PathKey, SimPath> = {
  merge: {
    label: 'Code merge',
    color: 'var(--business)',
    steps: [
      ['codecommit', 'A developer merges CRM-214 into dev.', { latest: '4be21c9', status: 'behind' }],
      ['eventbridge', 'The CI/CD pipeline finishes the merge build and runs the new indexer step with the old and new commit.', {}],
      ['queue', 'The indexer job starts and takes the lock for crm_portal / dev.', { status: 'indexing' }],
      ['diff', 'The worker fetches both commits from CodeCommit itself. Four files changed; nothing else is touched.', {}],
      ['code', 'Parsers find the new endpoint, handler, service and test.', {}],
      ['sqlmap', 'The service’s SQL writes lead_activities.due_at, type and lead_id.', {}],
      ['reconcile', 'Facts first, straight from the parsers: 4 nodes and 8 edges upserted, marked fact. No AI has touched them.', { dn: 4, de: 8 }],
      ['graph', 'The new code is now linked to the tables it really uses.', {}],
      ['context', 'The context builder reads the new code’s neighbourhood back from the graph, with the lead_activities card and related docs.', {}],
      ['bedrock', 'The model proposes: part of Lead Management, rule “one open reminder per lead”, each with evidence.', {}],
      ['reconcile', 'The proposals go in separately, marked proposed: 2 nodes and 3 edges. They can’t overwrite a fact.', { dn: 2, de: 3 }],
      ['postgres', 'Only now does the indexed commit for crm_portal / dev move to 4be21c9.', { indexed: '4be21c9', status: 'synced' }],
      ['gateway', 'Every answer now carries the new commit.', {}],
      ['pack', 'The next story that touches lead_activities, such as CRM-231, gets this in its context.md.', {}],
      ['agents', 'Agents mid-task on dev are told the graph moved, and re-check.', {}],
    ],
  },
  schema: {
    label: 'Nightly schema scan',
    color: 'var(--test)',
    steps: [
      ['eventbridge', '02:00. The nightly CronJob starts. The database never sends an event; the job goes to it.', { status: 'indexing' }],
      ['queue', 'One indexer job per database, in order.', {}],
      ['schemas', 'The worker reads the structure of dev, uat and production with the read-only catalog role. No rows.', {}],
      ['diff', 'uat has an index that dev doesn’t: drift found.', { drift: 1 }],
      ['catalog', 'The catalog snapshot is updated and the drift recorded.', {}],
      ['cards', 'No carded table changed, so no card needs review tonight.', {}],
      ['reconcile', '1 index node and 1 edge added. Nothing removed without confirming.', { dn: 1, de: 1 }],
      ['graph', 'Tables and columns now match tonight’s schema.', {}],
      ['postgres', 'Snapshot time recorded; the drift report is saved for the morning.', { schema: '18 Jan, 02:00', status: 'synced' }],
      ['fence', 'The fence check now uses tonight’s list of real tables and columns.', {}],
      ['gateway', 'Answers about these tables carry the new snapshot time.', {}],
      ['agents', 'The drift report reaches the pipeline owner in the morning list.', {}],
    ],
  },
  docs: {
    label: 'Spec updated',
    color: 'var(--memory)',
    steps: [
      ['eventbridge', '02:00. The nightly CronJob starts the document scan.', { status: 'indexing' }],
      ['queue', 'One indexer job per source: documents, TDRF, JIRA.', {}],
      ['docs', 'The worker fetches what changed: the CRM-231 tech spec is now v3, approved by the PO and tech lead.', {}],
      ['diff', 'Only that spec changed since last night. v2 will be retired.', {}],
      ['docindex', 'v3 is split into 9 sections and linked to CRM-231, LeadReminderService and lead_activities by name.', {}],
      ['reconcile', '9 section nodes and 14 links upserted; the v2 sections retired.', { dn: 9, de: 14 }],
      ['graph', 'The spec now sits next to the code and tables it describes.', {}],
      ['postgres', 'Section embeddings stored with version v3; v2’s removed from search.', { status: 'synced' }],
      ['gateway', 'Questions about lead reminders now return v3, with its version and date.', {}],
      ['pack', 'The context pack for CRM-231 cites spec v3, never “latest”.', {}],
    ],
  },
  fail: {
    label: 'Indexing fails',
    color: 'var(--bad)',
    steps: [
      ['codecommit', 'A developer merges CRM-219 into dev.', { latest: 'c71a05b', status: 'behind' }],
      ['eventbridge', 'The CI step starts the indexer as usual.', {}],
      ['queue', 'The indexer job starts and takes the lock for crm_portal / dev.', { status: 'indexing' }],
      ['diff', 'Seven files changed, one of them a large generated file.', {}],
      ['code', 'The parser fails on the generated file it should have skipped.', { status: 'failing' }, true],
      ['queue', 'Retried twice, then marked failed. The CI step shows red and the pipeline owner is told on Google Chat.', { dlq: 1, status: 'failed' }, true],
      ['graph', 'Nothing is half-written. The last good graph, at 9f1d2e0, stays exactly as it was.', {}],
      ['postgres', 'Recorded: failed, one commit behind.', {}],
      ['gateway', 'Every answer now says: graph at 9f1d2e0, repo at c71a05b.', {}],
      ['agents', 'Agents are told. The Coding agent reads its own branch for anything newer, and nobody treats the old graph as current.', {}],
    ],
  },
};

export const PATH_ORDER: PathKey[] = ['merge', 'schema', 'docs', 'fail'];

export const BASE: HudState = {
  latest: '9f1d2e0',
  indexed: '9f1d2e0',
  status: 'synced',
  nodes: 18412,
  edges: 61930,
  schema: '17 Jan, 02:00',
  drift: 0,
  dlq: 0,
};

export const SIM_STATUS: Record<SimStatus, { label: string; tone: 'good' | 'warn' | 'bad' }> = {
  synced: { label: 'Synced', tone: 'good' },
  behind: { label: 'Behind', tone: 'warn' },
  indexing: { label: 'Indexing', tone: 'warn' },
  failing: { label: 'Failing', tone: 'bad' },
  failed: { label: 'Failed, last good graph kept', tone: 'bad' },
};
