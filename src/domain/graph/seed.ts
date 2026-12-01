import type { KgEdge, KgEdgeType, KgGraph, KgNode, KgNodeType, KgProps, KgStatus } from './types';

/**
 * A small, real-shaped slice of the project graph on the dev branch:
 *  - crm_portal: the CRM-214 reminder code and the CRM-231 "snooze a reminder" story
 *  - lms_portal + fees_api: the TDRF-1042 fee reminder request (two repos linked by CALLS_ENDPOINT)
 * Names and paths are made up to show the format.
 */

const SHORT: Record<string, string> = { crm_portal: 'crm', lms_portal: 'lms', fees_api: 'fee' };

interface NodeOpts {
  status?: KgStatus;
  source?: string;
  props?: KgProps;
  commit?: string;
}

const COMMITS: Record<string, string> = { crm_portal: '4be21c9', lms_portal: 'a91f0d2', fees_api: '7c3e58b' };

export function nodeId(project: string, type: KgNodeType, name: string): string {
  return `${SHORT[project] ?? project}:dev:${type.toLowerCase()}:${name}`;
}

function node(project: string, type: KgNodeType, name: string, opts: NodeOpts = {}): KgNode {
  return {
    id: nodeId(project, type, name),
    type,
    name,
    project,
    branch: 'dev',
    status: opts.status ?? 'fact',
    source: opts.source ?? (type === 'Table' || type === 'Column' ? 'catalog 2027-01-18 02:00' : `${name}`),
    commit: opts.commit ?? COMMITS[project],
    props: opts.props ?? {},
  };
}

function edge(src: string, type: KgEdgeType, dst: string, status: KgStatus = 'fact', confidence?: number): KgEdge {
  return confidence === undefined ? { src, type, dst, status } : { src, type, dst, status, confidence };
}

const P = 'crm_portal';
const L = 'lms_portal';
const F = 'fees_api';

const crm = {
  project: node(P, 'Project', 'crm_portal', { source: 'set up once', props: { owners: 'CRM squad' } }),
  repo: node(P, 'Repo', 'crm_portal@dev', { source: 'CodeCommit', props: { branch: 'dev', indexed_commit: '4be21c9' } }),
  ui: node(P, 'Component', 'ui', { source: 'ui/', props: { language: 'TypeScript', has_dockerfile: true } }),
  api: node(P, 'Component', 'api', { source: 'api/', props: { language: 'PHP', has_dockerfile: true } }),
  modLeads: node(P, 'Module', 'api/leads', { source: 'api/leads/' }),
  modJobs: node(P, 'Module', 'api/jobs', { source: 'api/jobs/' }),
  modUi: node(P, 'Module', 'ui/leads', { source: 'ui/leads/' }),
  fRoutes: node(P, 'File', 'api/routes.php', { source: 'api/routes.php' }),
  fController: node(P, 'File', 'api/leads/LeadReminderController.php', { source: 'api/leads/LeadReminderController.php' }),
  fService: node(P, 'File', 'api/leads/LeadReminderService.php', { source: 'api/leads/LeadReminderService.php' }),
  fNote: node(P, 'File', 'api/leads/LeadNoteService.php', { source: 'api/leads/LeadNoteService.php' }),
  fActivity: node(P, 'File', 'api/leads/ActivityService.php', { source: 'api/leads/ActivityService.php' }),
  fImport: node(P, 'File', 'api/jobs/ActivityImportJob.php', { source: 'api/jobs/ActivityImportJob.php' }),
  fPanel: node(P, 'File', 'ui/leads/ReminderPanel.tsx', { source: 'ui/leads/ReminderPanel.tsx' }),
  epReminders: node(P, 'Endpoint', 'POST /leads/{id}/reminders', { source: 'api/routes.php:41', props: { method: 'POST', framework: 'Laravel' } }),
  epActivities: node(P, 'Endpoint', 'GET /leads/{id}/activities', { source: 'api/routes.php:38', props: { method: 'GET', framework: 'Laravel' } }),
  sController: node(P, 'Symbol', 'LeadReminderController.create', { source: 'api/leads/LeadReminderController.php:18', props: { kind: 'method', summary: 'Validates the request and asks the service to schedule a reminder.' } }),
  sSchedule: node(P, 'Symbol', 'LeadReminderService.schedule', { source: 'api/leads/LeadReminderService.php:22', props: { kind: 'method', summary: 'Creates one reminder activity for a lead, in UTC.' } }),
  sNote: node(P, 'Symbol', 'LeadNoteService.add', { source: 'api/leads/LeadNoteService.php:15', props: { kind: 'method', summary: 'Adds a note to a lead. Similar shape to reminders.' } }),
  sActivity: node(P, 'Symbol', 'ActivityService.log', { source: 'api/leads/ActivityService.php:30', props: { kind: 'method', summary: 'The one approved way to write lead activities.' } }),
  sImport: node(P, 'Symbol', 'ActivityImportJob.run', { source: 'api/jobs/ActivityImportJob.php:12', props: { kind: 'method', summary: 'Nightly import of calls and meetings from the dialler.' } }),
  sPanel: node(P, 'Symbol', 'ReminderPanel', { source: 'ui/leads/ReminderPanel.tsx:9', props: { kind: 'component', summary: 'Shows and creates reminders on the lead screen.' } }),
  q1: node(P, 'Query', 'LeadReminderService.schedule#1', { source: 'api/leads/LeadReminderService.php:31', props: { kind: 'orm', known: 'full' } }),
  q2: node(P, 'Query', 'LeadReminderService.schedule#2', { source: 'api/leads/LeadReminderService.php:26', props: { kind: 'orm', known: 'full' } }),
  q3: node(P, 'Query', 'ActivityImportJob.run#3', { source: 'api/jobs/ActivityImportJob.php:47', props: { kind: 'raw', known: 'full' } }),
  q4: node(P, 'Query', 'LeadNoteService.add#1', { source: 'api/leads/LeadNoteService.php:21', props: { kind: 'orm', known: 'full' } }),
  tActivities: node(P, 'Table', 'lead_activities', { props: { schema: 'public', kind: 'table', card_status: 'approved' } }),
  tLeads: node(P, 'Table', 'leads', { props: { schema: 'public', kind: 'table', card_status: 'approved' } }),
  tUsers: node(P, 'Table', 'users', { props: { schema: 'public', kind: 'table', card_status: 'draft' } }),
  cDue: node(P, 'Column', 'lead_activities.due_at', { props: { data_type: 'timestamptz', nullable: true, card_note: 'UTC. Show in the owner’s timezone.' } }),
  cType: node(P, 'Column', 'lead_activities.type', { props: { data_type: 'smallint', nullable: false, enum_values: '1 call, 2 meeting, 3 reminder' } }),
  cLeadId: node(P, 'Column', 'lead_activities.lead_id', { props: { data_type: 'bigint', nullable: false } }),
  cDeleted: node(P, 'Column', 'lead_activities.is_deleted', { props: { data_type: 'boolean', default: 'false', card_note: 'Soft delete. Never DELETE rows.' } }),
  cNote: node(P, 'Column', 'lead_activities.note', { props: { data_type: 'text', nullable: true } }),
  cLeadsId: node(P, 'Column', 'leads.id', { props: { data_type: 'bigint', is_pk: true } }),
  cOwner: node(P, 'Column', 'leads.owner_id', { props: { data_type: 'bigint', nullable: true } }),
  cStatus: node(P, 'Column', 'leads.status', { props: { data_type: 'varchar(20)', enum_values: 'new, contacted, won, lost' } }),
  cUsersId: node(P, 'Column', 'users.id', { props: { data_type: 'bigint', is_pk: true } }),
  testUnit: node(P, 'Test', 'LeadReminderServiceTest', { source: 'tests/unit/LeadReminderServiceTest.php', props: { suite: 'unit', owner: 'developers' } }),
  testNote: node(P, 'Test', 'LeadNoteServiceTest', { source: 'tests/unit/LeadNoteServiceTest.php', props: { suite: 'unit', owner: 'developers' } }),
  testAcceptance: node(P, 'Test', 'reminders.feature: snooze keeps one open reminder', { source: 'tests/acceptance/reminders.feature', props: { suite: 'acceptance', owner: 'QA (CODEOWNERS)', hidden: true } }),
  feature: node(P, 'Feature', 'lead-management', { status: 'proposed', source: 'ai, evidence: 3 files', props: { description: 'Leads, notes, calls and reminders for counsellors.' } }),
  rule: node(P, 'BusinessRule', 'One open reminder per lead', { status: 'proposed', source: 'ai, evidence: LeadReminderService.php:24', props: { evidence: 'schedule() closes the previous open reminder before inserting.' } }),
  doc: node(P, 'DocSection', 'CRM-231-spec@v3#2', { source: 'CRM-231 tech spec v3, section 2', props: { doc: 'CRM-231 tech spec', version: 'v3', heading: 'Snooze rules' } }),
};

const lms = {
  project: node(L, 'Project', 'lms_portal', { source: 'set up once' }),
  repo: node(L, 'Repo', 'lms_portal@dev', { source: 'CodeCommit', props: { branch: 'dev', indexed_commit: 'a91f0d2' } }),
  ui: node(L, 'Component', 'ui', { source: 'ui/', props: { language: 'TypeScript', has_dockerfile: true } }),
  fSettings: node(L, 'File', 'ui/fees/ReminderSettings.tsx', { source: 'ui/fees/ReminderSettings.tsx' }),
  sSettings: node(L, 'Symbol', 'ReminderSettings', { source: 'ui/fees/ReminderSettings.tsx:7', props: { kind: 'component', summary: 'Learner’s fee reminder preferences.' } }),
  doc: node(L, 'DocSection', 'TDRF-1042-brd@v3#1', { source: 'TDRF-1042 BRD v3, section 1', props: { doc: 'TDRF-1042 BRD', version: 'v3', heading: 'Reminder timing' } }),
};

const fee = {
  project: node(F, 'Project', 'fees_api', { source: 'set up once' }),
  repo: node(F, 'Repo', 'fees_api@dev', { source: 'CodeCommit', props: { branch: 'dev', indexed_commit: '7c3e58b' } }),
  api: node(F, 'Component', 'api', { source: 'api/', props: { language: 'Python', has_dockerfile: true } }),
  fJob: node(F, 'File', 'api/reminders/fee_reminder_job.py', { source: 'api/reminders/fee_reminder_job.py' }),
  ep: node(F, 'Endpoint', 'POST /fees/reminders/preview', { source: 'api/routes.py:88', props: { method: 'POST', framework: 'FastAPI' } }),
  sJob: node(F, 'Symbol', 'FeeReminderJob.run', { source: 'api/reminders/fee_reminder_job.py:14', props: { kind: 'function', summary: 'Finds fees due in N days and queues reminders.' } }),
  q: node(F, 'Query', 'FeeReminderJob.run#1', { source: 'api/reminders/fee_reminder_job.py:29', props: { kind: 'raw', known: 'partial' } }),
  tSchedules: node(F, 'Table', 'fee_schedules', { props: { schema: 'fees', kind: 'table', card_status: 'needs_review' } }),
  cDueDate: node(F, 'Column', 'fee_schedules.due_date', { props: { data_type: 'date', nullable: false } }),
  cPaid: node(F, 'Column', 'fee_schedules.paid_at', { props: { data_type: 'timestamptz', nullable: true } }),
  cLearner: node(F, 'Column', 'fee_schedules.learner_id', { props: { data_type: 'bigint', nullable: false } }),
  test: node(F, 'Test', 'test_fee_reminder_job', { source: 'tests/unit/test_fee_reminder_job.py', props: { suite: 'unit', owner: 'developers' } }),
  feature: node(F, 'Feature', 'fee-collection', { status: 'proposed', source: 'ai, evidence: 5 files', props: { description: 'Fee schedules, payments and reminders.' } }),
};

const C = crm;

export const SEED_GRAPH: KgGraph = {
  nodes: [...Object.values(crm), ...Object.values(lms), ...Object.values(fee)],
  edges: [
    // structure
    edge(C.project.id, 'CONTAINS', C.repo.id),
    edge(C.repo.id, 'CONTAINS', C.ui.id),
    edge(C.repo.id, 'CONTAINS', C.api.id),
    edge(C.api.id, 'CONTAINS', C.modLeads.id),
    edge(C.api.id, 'CONTAINS', C.modJobs.id),
    edge(C.ui.id, 'CONTAINS', C.modUi.id),
    edge(C.api.id, 'CONTAINS', C.fRoutes.id),
    edge(C.modLeads.id, 'CONTAINS', C.fController.id),
    edge(C.modLeads.id, 'CONTAINS', C.fService.id),
    edge(C.modLeads.id, 'CONTAINS', C.fNote.id),
    edge(C.modLeads.id, 'CONTAINS', C.fActivity.id),
    edge(C.modJobs.id, 'CONTAINS', C.fImport.id),
    edge(C.modUi.id, 'CONTAINS', C.fPanel.id),
    edge(C.fController.id, 'DEFINES', C.sController.id),
    edge(C.fService.id, 'DEFINES', C.sSchedule.id),
    edge(C.fNote.id, 'DEFINES', C.sNote.id),
    edge(C.fActivity.id, 'DEFINES', C.sActivity.id),
    edge(C.fImport.id, 'DEFINES', C.sImport.id),
    edge(C.fPanel.id, 'DEFINES', C.sPanel.id),
    // behaviour
    edge(C.epReminders.id, 'HANDLED_BY', C.sController.id),
    edge(C.epActivities.id, 'HANDLED_BY', C.sNote.id),
    edge(C.sController.id, 'CALLS', C.sSchedule.id),
    edge(C.sSchedule.id, 'CALLS', C.sActivity.id),
    edge(C.sNote.id, 'CALLS', C.sActivity.id),
    edge(C.sPanel.id, 'CALLS_ENDPOINT', C.epReminders.id),
    edge(C.sSchedule.id, 'RUNS', C.q1.id),
    edge(C.sSchedule.id, 'RUNS', C.q2.id),
    edge(C.sImport.id, 'RUNS', C.q3.id),
    edge(C.sNote.id, 'RUNS', C.q4.id),
    edge(C.q1.id, 'WRITES', C.cDue.id),
    edge(C.q1.id, 'WRITES', C.cType.id),
    edge(C.q1.id, 'WRITES', C.cLeadId.id),
    edge(C.q2.id, 'READS', C.cOwner.id),
    edge(C.q2.id, 'READS', C.cStatus.id),
    edge(C.q3.id, 'WRITES', C.cDue.id),
    edge(C.q3.id, 'WRITES', C.cType.id),
    edge(C.q4.id, 'WRITES', C.cNote.id),
    edge(C.q4.id, 'WRITES', C.cLeadId.id),
    // database
    edge(C.tActivities.id, 'CONTAINS', C.cDue.id),
    edge(C.tActivities.id, 'CONTAINS', C.cType.id),
    edge(C.tActivities.id, 'CONTAINS', C.cLeadId.id),
    edge(C.tActivities.id, 'CONTAINS', C.cDeleted.id),
    edge(C.tActivities.id, 'CONTAINS', C.cNote.id),
    edge(C.tLeads.id, 'CONTAINS', C.cLeadsId.id),
    edge(C.tLeads.id, 'CONTAINS', C.cOwner.id),
    edge(C.tLeads.id, 'CONTAINS', C.cStatus.id),
    edge(C.tUsers.id, 'CONTAINS', C.cUsersId.id),
    edge(C.cLeadId.id, 'FK_TO', C.cLeadsId.id),
    edge(C.cOwner.id, 'INFERRED_LINK', C.cUsersId.id, 'inferred', 0.92),
    // tests, meaning, docs
    edge(C.sSchedule.id, 'TESTED_BY', C.testUnit.id),
    edge(C.sNote.id, 'TESTED_BY', C.testNote.id),
    edge(C.sSchedule.id, 'TESTED_BY', C.testAcceptance.id),
    edge(C.sSchedule.id, 'PART_OF_FEATURE', C.feature.id, 'proposed'),
    edge(C.sNote.id, 'PART_OF_FEATURE', C.feature.id, 'proposed'),
    edge(C.sSchedule.id, 'ENFORCES', C.rule.id, 'proposed'),
    edge(C.doc.id, 'DESCRIBES', C.sSchedule.id),
    edge(C.doc.id, 'DESCRIBES', C.tActivities.id),
    // lms + fees (two repos, one request)
    edge(lms.project.id, 'CONTAINS', lms.repo.id),
    edge(lms.repo.id, 'CONTAINS', lms.ui.id),
    edge(lms.ui.id, 'CONTAINS', lms.fSettings.id),
    edge(lms.fSettings.id, 'DEFINES', lms.sSettings.id),
    edge(lms.sSettings.id, 'CALLS_ENDPOINT', fee.ep.id),
    edge(fee.project.id, 'CONTAINS', fee.repo.id),
    edge(fee.repo.id, 'CONTAINS', fee.api.id),
    edge(fee.api.id, 'CONTAINS', fee.fJob.id),
    edge(fee.fJob.id, 'DEFINES', fee.sJob.id),
    edge(fee.ep.id, 'HANDLED_BY', fee.sJob.id),
    edge(fee.sJob.id, 'RUNS', fee.q.id),
    edge(fee.q.id, 'READS', fee.cDueDate.id, 'fact'),
    edge(fee.q.id, 'READS', fee.cPaid.id, 'inferred', 0.8),
    edge(fee.tSchedules.id, 'CONTAINS', fee.cDueDate.id),
    edge(fee.tSchedules.id, 'CONTAINS', fee.cPaid.id),
    edge(fee.tSchedules.id, 'CONTAINS', fee.cLearner.id),
    edge(fee.sJob.id, 'TESTED_BY', fee.test.id),
    edge(fee.sJob.id, 'PART_OF_FEATURE', fee.feature.id, 'proposed'),
    edge(lms.doc.id, 'DESCRIBES', fee.sJob.id),
    edge(lms.doc.id, 'DESCRIBES', fee.tSchedules.id),
  ],
};

/** Handy ids for the guided demo. */
export const KG_IDS = {
  dueAt: crm.cDue.id,
  schedule: crm.sSchedule.id,
  remindersEndpoint: crm.epReminders.id,
  activitiesTable: crm.tActivities.id,
  importJob: crm.sImport.id,
  feeEndpoint: fee.ep.id,
  feeJob: fee.sJob.id,
} as const;
