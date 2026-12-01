import type { DeptId, RecipePhase } from '../../domain/types';

/** SDLC coverage map (jury response, section 7). */
export interface CoverageRow {
  stage: string;
  today: string;
  phase1: string;
  phase2: string;
  decides: string;
}

export const COVERAGE: CoverageRow[] = [
  { stage: 'Requirements', today: 'BA / product owner, by hand', phase1: 'Intake, Requirements', phase2: '–', decides: 'Requester, product owner' },
  { stage: 'UX / UI design', today: 'Product owner + UI/UX', phase1: 'UX/UI (built first)', phase2: '–', decides: 'Requester signs off the mockup' },
  { stage: 'Architecture', today: 'Nobody', phase1: 'Specs & Architect (combined)', phase2: 'Architecture (its own lane)', decides: 'Tech lead' },
  { stage: 'Database', today: 'Developers', phase1: '–', phase2: 'DB', decides: 'Tech lead / DBA' },
  { stage: 'Build', today: '10 developers', phase1: 'Coding', phase2: '–', decides: 'Developer reviews the code' },
  { stage: 'Functional testing', today: '4 QA', phase1: 'Testing', phase2: 'Test design (own lane)', decides: 'QA' },
  { stage: 'Performance and security', today: 'Not done', phase1: 'Testing (basic)', phase2: 'Security, Performance', decides: 'QA + Shield' },
  { stage: 'Release and cloud', today: 'DevOps + Infra', phase1: 'AWS DevOps', phase2: 'Cloud & Cost', decides: 'Developer + manager' },
  { stage: 'Operate and improve', today: 'By hand', phase1: 'Watch and self-heal (inside DevOps)', phase2: 'Work Discovery', decides: 'Head of Tech' },
];

export interface RecipeStep {
  phase: RecipePhase;
  who: 'agent' | 'person';
  night?: boolean;
  text: string;
}

export interface DeptPipeline {
  dept: DeptId;
  title: string;
  steps: RecipeStep[];
  targets: string[];
  note: string;
}

/** The same 5-part recipe outside Tech (jury response, section 9, and the departments slide). */
export const DEPT_PIPELINES: DeptPipeline[] = [
  {
    dept: 'ops',
    title: 'University enrolment files',
    steps: [
      { phase: 'capture', who: 'person', text: 'A student uploads documents in the app or the CRM.' },
      { phase: 'prepare', who: 'agent', night: true, text: 'The Document Checker reads each upload overnight and ticks it against that university’s and course’s checklist.' },
      { phase: 'decide', who: 'person', text: 'An Ops executive approves the exceptions only and signs off the batch.' },
      { phase: 'do', who: 'agent', text: 'The Batch Preparer readies the university submission. Personal data leaves TLE, so a person submits it (L3).' },
      { phase: 'check', who: 'agent', night: true, text: 'The Student Chaser sends an approved reminder for anything missing (L1) and tracks every file to its enrolment number.' },
    ],
    targets: ['Files right the first time ≥95%', 'University return rate halved', 'Documents checked the same day'],
    note: 'The agent that checks is not the one that submits; the university’s acceptance plays the part of UAT.',
  },
  {
    dept: 'finance',
    title: 'Fee reconciliation',
    steps: [
      { phase: 'capture', who: 'agent', night: true, text: 'Gateway settlements and bank credits arrive after midnight.' },
      { phase: 'prepare', who: 'agent', night: true, text: 'The Ledger Matcher matches every settlement and credit to the student ledger.' },
      { phase: 'decide', who: 'person', text: 'An accounts executive approves the mismatches, explained in plain words.' },
      { phase: 'do', who: 'person', text: 'Approved entries are posted; no agent posts on its own.' },
      { phase: 'check', who: 'agent', night: true, text: 'An audit check compares posted entries with the bank before the day starts.' },
    ],
    targets: ['Every settlement matched by 9 AM', 'Mismatches explained, not just listed', 'Zero entries posted without a person'],
    note: 'Measured for a quarter before any value is counted.',
  },
];

/** Work Discovery heat map: demo hours lost per month (metadata only, team level). */
export const DISCOVERY_ROWS: { dept: DeptId; hours: number[] }[] = [
  { dept: 'tech', hours: [62, 48, 30, 24, 40] },
  { dept: 'ops', hours: [55, 120, 22, 70, 35] },
  { dept: 'finance', hours: [18, 85, 26, 40, 64] },
  { dept: 'admissions', hours: [72, 44, 38, 30, 20] },
  { dept: 'support', hours: [96, 52, 14, 28, 18] },
  { dept: 'hr', hours: [30, 26, 12, 34, 10] },
];

export const DISCOVERY_GUARDRAILS = [
  'Metadata only, opt-in per department: no screen recording or keystrokes.',
  'Team-level results only, in groups of 5 or more. Never used to rate individuals.',
  'Notice and consent under DPDP, reviewed by the DPO; 90-day retention.',
  'The first month uses only data we already hold: TDRF, JIRA and Mochi questions.',
];

export const MOCHI_POINTS = [
  { title: 'Another way in', body: 'When a question to Mochi turns out to be a change request, Mochi hands it to Intake with the summary, the requester and the department. Intake reads it back before filing.' },
  { title: 'Status goes back', body: 'Anyone can ask Mochi “where is my request?” and get the live status from Flight Control.' },
  { title: 'Patterns come in', body: 'Mochi’s question log, anonymised and counted, feeds Work Discovery: 40 people asking for the same report becomes a self-serve report.' },
];
