import type { Department, DeptId, Project } from '../domain/types';

export const DEPARTMENTS: Department[] = [
  { id: 'tech', name: 'Technology', short: 'Tech', icon: 'cpu', color: '#257DE0', ownPipelineFrom: 'pilot', pipeline: 'TDRF request pipeline: from an email to production' },
  { id: 'ops', name: 'Operations', short: 'Ops', icon: 'clipboard-check', color: '#F47230', ownPipelineFrom: 'company', pipeline: 'University enrolment files: documents checked overnight, Ops approves exceptions' },
  { id: 'finance', name: 'Finance', short: 'Finance', icon: 'landmark', color: '#00B894', ownPipelineFrom: 'company', pipeline: 'Fee reconciliation: settlements matched after midnight, a person approves' },
  { id: 'admissions', name: 'Admissions', short: 'Admissions', icon: 'graduation-cap', color: '#F2A600', ownPipelineFrom: 'company', pipeline: 'Application checks and counsellor follow-ups' },
  { id: 'support', name: 'Student support', short: 'Support', icon: 'life-buoy', color: '#EE7FAC', ownPipelineFrom: 'company', pipeline: 'Ticket triage, answers from the knowledge base, escalation' },
  { id: 'hr', name: 'HR', short: 'HR', icon: 'users-round', color: '#008A17', ownPipelineFrom: 'company', pipeline: 'Offer letters, onboarding packs and policy questions' },
];

export function deptById(id: DeptId): Department {
  const d = DEPARTMENTS.find((x) => x.id === id);
  if (!d) throw new Error(`Unknown department ${id}`);
  return d;
}

export const PROJECTS: Project[] = [
  { id: 'lms_portal', name: 'LMS portal', dept: 'tech', jiraPrefix: 'LMS', components: ['ui/', 'api/'] },
  { id: 'fees_api', name: 'Fees API', dept: 'tech', jiraPrefix: 'FEE', components: ['api/'] },
  { id: 'crm_portal', name: 'CRM portal', dept: 'tech', jiraPrefix: 'CRM', components: ['ui/', 'api/'] },
  { id: 'admissions_app', name: 'Admissions app', dept: 'tech', jiraPrefix: 'ADM', components: ['ui/', 'api/'] },
  { id: 'enrolment_ops', name: 'Enrolment ops', dept: 'tech', jiraPrefix: 'ENR', components: ['ui/', 'api/'] },
];
