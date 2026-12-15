/**
 * One Architecture Agent run, replayed on made-up data. Everything here comes from the agent's own
 * worked example (architecture-agent repo: examples/skilling-portal): the BRD, the interview log,
 * the readback, the 19-section document, the §18 table and the Jira hand-off. Nothing calls a model.
 */

export type Way = 'poa' | 'tdrf' | 'jira' | 'hand';

export const WAYS_IN: { id: Way; label: string; how: string; endpoint: string }[] = [
  { id: 'poa', label: 'POA brief (Track C)', how: 'POA sends a brief; the decisions it settles are never asked again.', endpoint: 'POST /api/brief' },
  { id: 'tdrf', label: 'TDRF request', how: 'What to build and what already exists; only the new or changed parts are designed.', endpoint: 'POST /api/tdrf/request' },
  { id: 'jira', label: 'Jira label', how: 'An issue labelled needs-architecture becomes a run; news goes back as comments.', endpoint: 'POST /api/connectors/jira/sync' },
  { id: 'hand', label: 'By hand', how: 'A developer pastes requirements or attaches files in the agent’s own UI.', endpoint: 'POST /api/session' },
];

export const REQUEST = {
  key: 'TDRF-1060',
  project: 'SkillPath',
  summary: 'Skilling and placement portal for 300 centres in 9 states: enrolment to placement, plus a 6-month retention follow-up.',
  facts: [
    { text: '50,000 learners a year, about 15% under 18', tag: 'stated' },
    { text: '900 trainers; some classes have no reliable internet', tag: 'stated' },
    { text: 'AWS, India hosting, 5 TypeScript/React developers, 4-month MVP, ≤ ₹1.5 L a month', tag: 'stated' },
    { text: 'Peak about 15 requests a second at batch start', tag: 'inferred' },
    { text: 'One funder asked for Aadhaar numbers', tag: 'stated' },
  ] as { text: string; tag: 'stated' | 'inferred' }[],
  settled: 14,
  toAsk: 15,
};

export interface Question {
  id: string;
  /** Catalogue id (A1 … G5). */
  decision: string;
  topic: string;
  ask: string;
  /** Recommended option first. */
  options: string[];
  why: string;
  /** What the developer picked in the worked example (index into options). */
  picked: number;
  /** What the agent said back when the developer did not take the recommendation. */
  agentNote?: string;
}

export interface Round {
  title: string;
  questions: Question[];
}

export const ROUNDS: Round[] = [
  {
    title: 'Shape',
    questions: [
      { id: 'q1', decision: 'B1', topic: 'Style', ask: 'Architecture style for 5 devs, a 4-month MVP and ~15 req/s?', options: ['Modular monolith', 'Microservices', 'Serverless-first'], why: 'Fits a 5-dev team and a 4-month MVP; modules can be pulled out later.', picked: 0 },
      { id: 'q2', decision: 'B3', topic: 'Clients', ask: 'Client channels, given trainers need offline attendance?', options: ['PWA + React Native trainer app', 'PWA for everyone', 'Native Android for trainers'], why: 'React Native gives reliable offline storage and background sync; the team knows React.', picked: 0 },
      { id: 'q3', decision: 'C1', topic: 'Database', ask: 'Primary database?', options: ['PostgreSQL on RDS', 'Aurora Serverless v2', 'DynamoDB'], why: 'Relational data and funder reports with joins; row-level security.', picked: 0 },
      { id: 'q4', decision: 'C3', topic: 'Reporting', ask: 'Reporting store for funder dashboards?', options: ['Postgres + read replica now, lake later', 'De-identified S3 + Athena lake from day 1', 'Redshift Serverless'], why: 'Enough for year-1 volumes and the cheapest.', picked: 1, agentNote: 'Accepted: a nightly de-identified export (no names or phones) feeds the lake; funders read only from it.' },
    ],
  },
  {
    title: 'Integration and identity',
    questions: [
      { id: 'q5', decision: 'E1', topic: 'Identity', ask: 'Identity provider for learners, employers and staff?', options: ['Cognito + Google Workspace for staff', 'Keycloak on Fargate', 'Auth0'], why: 'Managed, cheap at 50k users, supports phone OTP.', picked: 0 },
      { id: 'q6', decision: 'E2', topic: 'Login', ask: 'Login methods?', options: ['Phone OTP + Google SSO for staff', 'Email + password + MFA', 'Aadhaar eKYC'], why: 'Learners rarely use email; staff already use Google.', picked: 0 },
      { id: 'q7', decision: 'D1', topic: 'Async work', ask: 'OTP, reminders, CSV export and certificate PDFs?', options: ['SQS + workers + EventBridge Scheduler', 'EventBridge bus for everything', 'Synchronous only'], why: 'Peak OTP bursts must not fail; follow-ups are timed.', picked: 0 },
      { id: 'q8', decision: 'D2', topic: 'Messaging', ask: 'SMS and WhatsApp provider (DLT registration needed)?', options: ['Provider adapter + outbox', 'AWS End User Messaging direct', 'Twilio direct'], why: 'Procurement picks the provider later without a code change.', picked: 0 },
    ],
  },
  {
    title: 'DPDP Act 2023',
    questions: [
      { id: 'q9', decision: 'F2', topic: 'Children', ask: 'About 15% of learners are under 18. How do we handle their data?', options: ['Guardian OTP consent; no tracking; hidden from employers', 'Block under-18 registration', 'Treat as exempt'], why: 'Keeps 7,500 learners a year in the programme and meets §9 of the Act.', picked: 0 },
      { id: 'q10', decision: 'F3', topic: 'Consent', ask: 'Consent management?', options: ['Built-in purpose-wise ledger', 'A registered Consent Manager', 'Legitimate use only'], why: 'Three purposes, four languages, one-tap withdrawal.', picked: 0 },
      { id: 'q11', decision: 'F4', topic: 'Retention', ask: 'Keep learner records how long after the programme?', options: ['Purpose-based (documents 1y, profile 3y)', 'Other: as recommended, but placement records 7 years', '7 years for everything'], why: 'Matches each purpose; deletion is automated.', picked: 1, agentNote: 'Placement records 7 years because the funder contract says so. Recorded as risk R-3 for legal; contact details are erased after 3 years.' },
      { id: 'q12', decision: 'F5', topic: 'Aadhaar', ask: 'A funder asked for Aadhaar to de-duplicate. What do we do?', options: ['Don’t collect it in the MVP', 'Tokenised Aadhaar Data Vault', 'Last 4 digits only'], why: 'De-duplicate on phone + DOB + name; open question Q-1 to the funder.', picked: 0 },
    ],
  },
  {
    title: 'Operations',
    questions: [
      { id: 'q13', decision: 'G1', topic: 'Compute', ask: 'Compute?', options: ['ECS Fargate', 'Lambda', 'EKS'], why: 'Containers without running Kubernetes; no EKS skills on the team.', picked: 0 },
      { id: 'q14', decision: 'G2', topic: 'DR', ask: 'Availability and disaster recovery?', options: ['Multi-AZ + backups copied to Hyderabad (RTO 4h / RPO 15m)', 'Active-passive Mumbai ↔ Hyderabad', 'Single-AZ'], why: 'Centre hours only; active-passive doubles the database cost.', picked: 0, agentNote: 'The developer first picked active-passive; the agent showed it breaks the ₹1.5 L budget and costs 2–3 weeks, and they went back to the recommendation.' },
      { id: 'q15', decision: 'G3', topic: 'IaC and CI', ask: 'Infrastructure as code and CI/CD?', options: ['Terraform + GitHub Actions + scan gate', 'AWS CDK + CodePipeline', 'Manual console'], why: 'OIDC to AWS; Gitleaks → Semgrep → Trivy before merge.', picked: 0 },
    ],
  },
];

export const ASSUMPTIONS = ['p95 API latency under 500 ms', 'Peak 15 req/s at 3× headroom', 'About 2 MB per document, 3 documents per learner'];

export const OPEN_QUESTIONS = ['Q-1 Is Aadhaar mandatory for the funder?', 'Q-2 When does the state mission API arrive?', 'Q-3 Legal sign-off on 7-year retention'];

export const SECTIONS = [
  'Summary', 'Requirements digest', 'Architecture overview', 'Components and services', 'Technology stack', 'Data model',
  'APIs', 'Integrations', 'Key flows', 'Deployment', 'Security', 'DPDP Act 2023 compliance', 'Non-functional requirements',
  'Observability and operations', 'Risks, trade-offs and open questions', 'Decision log', 'Traceability',
  'Mandatory standards compliance', 'Next steps',
];

/** The §18 table of the worked example, counted per family. */
export const STANDARDS: { family: string; name: string; met: number }[] = [
  { family: 'SEC', name: 'API security', met: 9 },
  { family: 'VAL', name: 'Input validation', met: 6 },
  { family: 'DB', name: 'Database design', met: 10 },
  { family: 'SCL', name: 'Scale to 3 lakh users', met: 9 },
  { family: 'RES', name: 'Resilience and DDoS', met: 9 },
  { family: 'BLD', name: 'Build-time quality gates', met: 6 },
  { family: 'OPS', name: 'Observability', met: 5 },
  { family: 'DPD', name: 'DPDP', met: 8 },
];

export const JIRA_TICKETS: { ref: string; type: 'Epic' | 'Story' | 'Task'; summary: string }[] = [
  { ref: 'EPIC', type: 'Epic', summary: 'SkillPath: build per architecture' },
  { ref: 'C1', type: 'Story', summary: 'Identity: Cognito, user ↔ role ↔ centre/state scope, sessions' },
  { ref: 'C2', type: 'Story', summary: 'Learner: profile, education, documents, verification' },
  { ref: 'C3', type: 'Story', summary: 'Privacy: notices, consent ledger, guardian consent, retention jobs' },
  { ref: 'C4', type: 'Story', summary: 'Catalogue: centres, courses, batches, enrolments' },
  { ref: 'C5', type: 'Story', summary: 'Attendance: offline sync endpoint, corrections' },
  { ref: 'C6', type: 'Story', summary: 'Assessment: tests, scores, QR certificates' },
  { ref: 'C7', type: 'Story', summary: 'Jobs: employers, posts, matching, shortlists' },
  { ref: 'C8', type: 'Story', summary: 'Placement: placements, 1/3/6-month follow-ups' },
  { ref: 'C9', type: 'Story', summary: 'Notification: templates in 4 languages, outbox, retries' },
  { ref: 'C10', type: 'Story', summary: 'Reporting: de-identified lake export, state CSV' },
  { ref: 'C11', type: 'Story', summary: 'Audit: append-only events, admin console' },
  { ref: 'I1', type: 'Task', summary: 'Integrate SMS + WhatsApp provider (DLT-registered)' },
  { ref: 'I2', type: 'Task', summary: 'Integrate Cognito SMS (OTP)' },
  { ref: 'I3', type: 'Task', summary: 'Integrate Google Workspace' },
  { ref: 'I4', type: 'Task', summary: 'Integrate the state skill mission portal' },
  { ref: 'NFR', type: 'Task', summary: 'Meet the non-functional targets' },
];

export const LIVE_APP = 'https://architecture-agent.vercel.app';

export const ALL_QUESTIONS: Question[] = ROUNDS.flatMap((r) => r.questions);
