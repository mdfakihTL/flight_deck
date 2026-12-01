import type { RepoSync } from '../domain/graph/types';
import { HOUR } from '../domain/time';
import type { Lesson, TableCard } from '../domain/types';

export function seedLessons(t: number): Lesson[] {
  return [
    { id: 'les-1', text: 'The Fees API needs an idempotency key on every POST, or a retry can charge twice.', fromKey: 'TDRF-0990', proposedBy: 'testing', at: t - 30 * HOUR, status: 'proposed' },
    { id: 'les-2', text: 'Admission season (Mar–Jun) doubles traffic on admissions_app: load-test at 2× normal.', fromKey: 'TDRF-1004', proposedBy: 'devops', at: t - 54 * HOUR, status: 'proposed' },
    { id: 'les-3', text: 'lead_activities.due_at is UTC. Always convert to the owner’s timezone in the UI.', fromKey: 'CRM-214', proposedBy: 'coding', at: t - 9 * 24 * HOUR, status: 'approved', decidedBy: 'farah' },
    { id: 'les-4', text: 'Base image node:18 is end-of-life. Use node:22-alpine on ARM64.', fromKey: 'LMS-271', proposedBy: 'devops', at: t - 15 * 24 * HOUR, status: 'approved', decidedBy: 'farah' },
    { id: 'les-5', text: 'Never write lead_activities with raw SQL: go through ActivityService.log.', fromKey: 'CRM-219', proposedBy: 'specs', at: t - 20 * 24 * HOUR, status: 'approved', decidedBy: 'nisha' },
  ];
}

export function seedTableCards(): TableCard[] {
  return [
    {
      table: 'lead_activities', project: 'crm_portal', meaning: 'One row per call, meeting or reminder logged against a lead.', status: 'approved', schemaSeen: '2027-01-17', approvedBy: 'farah',
      columns: [
        { name: 'due_at', note: 'UTC. Show in the owner’s timezone.' },
        { name: 'type', note: '1 = call, 2 = meeting, 3 = reminder' },
        { name: 'is_deleted', note: 'Soft delete. Never DELETE rows.' },
        { name: 'created_by', note: 'Set by the API, never by the client.' },
      ],
      rules: ['Write through ActivityService, not raw SQL.'],
    },
    {
      table: 'leads', project: 'crm_portal', meaning: 'One row per prospective learner the counsellors work with.', status: 'approved', schemaSeen: '2027-01-17', approvedBy: 'nisha',
      columns: [
        { name: 'owner_id', note: 'The counsellor who owns the lead. Links to users.id (not declared).' },
        { name: 'status', note: 'new, contacted, won, lost. Only the lead service moves it.' },
      ],
      rules: ['Never expose phone numbers in exports; use the masked view.'],
    },
    {
      table: 'users', project: 'crm_portal', meaning: 'Staff who sign in to the CRM.', status: 'draft', schemaSeen: '2027-01-17',
      columns: [{ name: 'id', note: 'Primary key.' }],
      rules: ['Drafted by the Specs & Architect agent: waiting for a tech lead.'],
    },
    {
      table: 'fee_schedules', project: 'fees_api', meaning: 'Each learner’s instalments with due dates.', status: 'needs_review', schemaSeen: '2027-01-10',
      columns: [
        { name: 'due_date', note: 'Date only, IST.' },
        { name: 'paid_at', note: 'Null until paid. Reminders stop when set.' },
      ],
      rules: ['Schema changed on 15 Jan (new column waiver_code): card flagged for review.'],
    },
  ];
}

export function seedRepos(t: number): RepoSync[] {
  return [
    { repo: 'crm_portal', branch: 'dev', latest: '4be21c9', indexed: '4be21c9', status: 'synced', lastRun: t - 7 * HOUR, nodes: 18412, edges: 61930 },
    { repo: 'crm_portal', branch: 'uat', latest: 'e07b2d1', indexed: 'e07b2d1', status: 'synced', lastRun: t - 7 * HOUR, nodes: 18388, edges: 61804 },
    { repo: 'crm_portal', branch: 'master', latest: '9f1d2e0', indexed: '9f1d2e0', status: 'synced', lastRun: t - 7 * HOUR, nodes: 18301, edges: 61522 },
    { repo: 'lms_portal', branch: 'dev', latest: 'a91f0d2', indexed: 'a91f0d2', status: 'synced', lastRun: t - 6 * HOUR, nodes: 24880, edges: 80114 },
    { repo: 'lms_portal', branch: 'master', latest: '5c2e7f8', indexed: '5c2e7f8', status: 'synced', lastRun: t - 6 * HOUR, nodes: 24710, edges: 79620 },
    { repo: 'fees_api', branch: 'dev', latest: '91ab3f0', indexed: '7c3e58b', status: 'behind', lastRun: t - 0.4 * HOUR, nodes: 6210, edges: 19077 },
    { repo: 'admissions_app', branch: 'dev', latest: 'c4d9e21', indexed: 'c4d9e21', status: 'synced', lastRun: t - 5 * HOUR, nodes: 15302, edges: 49876 },
    { repo: 'enrolment_ops', branch: 'dev', latest: '3aa71b0', indexed: '3aa71b0', status: 'synced', lastRun: t - 5 * HOUR, nodes: 7420, edges: 22031 },
  ];
}
