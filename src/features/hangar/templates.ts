import { CARD_TEMPLATE, CARD_VERSION, type AgentCard } from '../../domain/agentCard';
import type { DeptId } from '../../domain/types';

export interface AgentTemplate {
  id: string;
  label: string;
  blurb: string;
  /** Which roadmap gap it fills, in a few words. */
  fills: string;
  dept: DeptId;
  card: AgentCard;
}

function card(c: Omit<AgentCard, 'cardVersion' | 'readback' | 'evals'>): AgentCard {
  return { cardVersion: CARD_VERSION, readback: { inputs: c.work.reads, outputs: c.work.writes }, evals: {}, ...c };
}

/** Starting points for the Hangar. Each fills a gap the jury named, or a Phase 3 department need. */
export const TEMPLATES: AgentTemplate[] = [
  {
    id: 'a11y',
    label: 'Accessibility Checker',
    blurb: 'Keyboard and screen-reader checks on every changed screen.',
    fills: 'Phase 3 · Tech quality',
    dept: 'tech',
    card: CARD_TEMPLATE,
  },
  {
    id: 'ux-review',
    label: 'UX Reviewer',
    blurb: 'Compares built screens with the approved mockup before UAT.',
    fills: 'Jury ask: “not what I asked for”',
    dept: 'tech',
    card: card({
      agent: { id: 'ux-reviewer', name: 'UX Reviewer', mission: 'Compares every built screen with the approved mockup and flags differences before UAT starts.', lane: 'test', phase: 1, owner: '', icon: 'scan-eye', color: '#00B894' },
      brain: { provider: 'bedrock-india', model: 'Claude Opus 5.5', tier: 'deep', note: 'Checker: strict settings' },
      work: {
        starts: ['A deploy reaches dev and the story has an approved mockup'],
        reads: ['Approved mockup', 'Built screens in dev'],
        writes: ['Screen-by-screen difference report', 'JIRA bugs for real differences'],
        handsTo: ['The builder (differences)', 'QA (H5 evidence)'],
        never: ['Changes the mockup', 'Writes product code'],
      },
      crew: { uses: ['pii-shield', 'kg-navigator', 'plain-writer', 'cost-meter'], brings: [{ id: 'screen-differ', name: 'Screen Differ', purpose: 'Takes screenshots of each state and lines them up with the mockup.', kind: 'tool', scope: 'exclusive', wallSafe: false, tools: ['Playwright screenshots'], icon: 'layout-template' }] },
      contextPack: ['Approved mockups', 'Acceptance criteria', 'Code map (files it touches)'],
      commands: ['run_sandbox_tests', 'file_jira_bug'],
      budget: { dailyCeiling: 400, perJobCap: 35 },
    }),
  },
  {
    id: 'db',
    label: 'DB agent',
    blurb: 'Database changes that can go back: expand, migrate, contract.',
    fills: 'Jury ask: a database agent',
    dept: 'tech',
    card: card({
      agent: { id: 'db-migrator', name: 'DB Migrator', mission: 'Writes database changes that can go back, each with a tested undo script, and drafts table cards for new tables.', lane: 'build', phase: 2, owner: '', icon: 'database', color: '#F47230' },
      brain: { provider: 'bedrock-india', model: 'Claude Sonnet 5.5', tier: 'balanced' },
      work: {
        starts: ['An approved spec needs a schema change'],
        reads: ['Database catalog', 'Table cards', 'Who writes each column'],
        writes: ['Migration and undo script', 'Table card draft'],
        handsTo: ['Tech lead / DBA (L2 in dev and UAT, L3 in production)'],
        never: ['Drops a column before the release is stable', 'Reads table rows (structure only)'],
      },
      crew: { uses: ['pii-shield', 'sql-reader', 'kg-navigator', 'cost-meter'], brings: [{ id: 'undo-scripter', name: 'Undo Scripter', purpose: 'Writes and dry-runs the undo script for every migration.', kind: 'ai', scope: 'exclusive', wallSafe: false, tools: ['UAT database (structure)'], icon: 'history' }] },
      contextPack: ['Table cards', 'Code map (files it touches)', 'Graph: Table', 'Graph: Column', 'Graph: Query'],
      commands: ['read_code', 'db_change_dev_uat', 'prod_schema_change'],
      budget: { dailyCeiling: 600, perJobCap: 90 },
    }),
  },
  {
    id: 'security',
    label: 'Security reviewer',
    blurb: 'Looks for routes, packages and calls nobody asked for.',
    fills: 'Jury ask: backdoors and vulnerabilities',
    dept: 'tech',
    card: card({
      agent: { id: 'sec-reviewer', name: 'Security Reviewer', mission: 'Checks every pull request for routes, permissions, packages and outside calls that the spec never asked for.', lane: 'test', phase: 2, owner: '', icon: 'shield-alert', color: '#00B894' },
      brain: { provider: 'bedrock-india', model: 'Claude Opus 5.5', tier: 'deep', note: 'Checker: strict settings' },
      work: {
        starts: ['Every pull request', 'Every UAT release'],
        reads: ['Code diff', 'Approved spec', 'Package allow-list', 'Scan reports'],
        writes: ['Findings, HIGH and CRITICAL first'],
        handsTo: ['Security lead', 'The developer'],
        never: ['Approves anything', 'Writes product code'],
      },
      crew: { uses: ['pii-shield', 'code-mapper', 'scan-explainer', 'cost-meter'], brings: [{ id: 'pkg-allowlist', name: 'Package Guard', purpose: 'Flags invented or look-alike packages against the private mirror.', kind: 'rules', scope: 'exclusive', wallSafe: true, tools: ['Package mirror'], icon: 'list-checks' }] },
      contextPack: ['Approved specs', 'Code map (files it touches)', 'DevOps standards'],
      commands: ['read_code', 'dast_scan_uat'],
      budget: { dailyCeiling: 700, perJobCap: 80 },
    }),
  },
  {
    id: 'release',
    label: 'Release notes',
    blurb: 'Plain release notes for every production release.',
    fills: 'Phase 3 · Docs and release notes',
    dept: 'tech',
    card: card({
      agent: { id: 'release-writer', name: 'Release Notes Writer', mission: 'Writes release notes in plain words for every production release and posts them where requesters will see them.', lane: 'build', phase: 3, owner: '', icon: 'scroll-text', color: '#F47230' },
      brain: { provider: 'bedrock-india', model: 'Claude Haiku 5.5', tier: 'fast' },
      work: {
        starts: ['A release reaches production and smoke tests are green'],
        reads: ['Release ledger row', 'Stories in the release', 'Approved BRD summaries'],
        writes: ['Release notes', 'Google Chat post'],
        handsTo: ['Requesters of each story'],
        never: ['Mentions a feature behind an off feature flag', 'Includes personal data or internal hostnames'],
      },
      crew: { uses: ['pii-shield', 'plain-writer', 'notifier', 'cost-meter'], brings: [{ id: 'flag-reader', name: 'Flag Reader', purpose: 'Reads which feature flags are on, so notes mention only live features.', kind: 'tool', scope: 'exclusive', wallSafe: true, tools: ['Feature flags (read)'], icon: 'flag' }] },
      contextPack: ['Release ledger', 'Feature catalogue'],
      commands: ['read_code', 'draft_doc'],
      budget: { dailyCeiling: 300, perJobCap: 30 },
    }),
  },
  {
    id: 'ops-docs',
    label: 'Ops Document Checker',
    blurb: 'Checks enrolment files against each university’s checklist overnight.',
    fills: 'Second department: Operations',
    dept: 'ops',
    card: card({
      agent: { id: 'ops-doc-checker', name: 'Enrolment File Checker', mission: 'Reads every enrolment upload overnight and ticks it against that university’s and course’s checklist.', lane: 'test', phase: 3, owner: '', icon: 'scan-text', color: '#00B894' },
      brain: { provider: 'bedrock-india', model: 'Claude Sonnet 5.5', tier: 'balanced' },
      work: {
        starts: ['A student uploads documents'],
        reads: ['University and course checklists', 'Uploaded documents (masked)'],
        writes: ['Checklist result per file', 'Missing or blurred items'],
        handsTo: ['Ops executive (exceptions only)'],
        never: ['Submits anything to a university', 'Keeps a copy of a document'],
      },
      crew: { uses: ['pii-shield', 'plain-writer', 'cost-meter'], brings: [{ id: 'ocr-reader', name: 'Document Reader', purpose: 'Reads marksheets, IDs and photos and returns only the fields the checklist needs.', kind: 'ai', scope: 'exclusive', wallSafe: false, tools: ['Masked document store'], icon: 'scan-eye' }] },
      contextPack: ['University checklists'],
      commands: ['read_code'],
      budget: { dailyCeiling: 800, perJobCap: 15 },
    }),
  },
];
