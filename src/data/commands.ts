import type { AutoFix, Command, Factors } from '../domain/types';

function f(where: number, undo: number, data: number, reach: number, cost: number): Factors {
  return { where, undo, data, reach, cost } as Factors;
}

/**
 * The command catalogue: every action an agent can ask for, scored once by fixed rules.
 * A command missing from here is blocked and goes to L3.
 */
export const COMMANDS: Command[] = [
  { id: 'read_code', label: 'Read code and docs', plain: 'Read code, specs and the project graph', factors: f(0, 0, 0, 0, 0), agentIds: ['intake', 'requirements', 'uxui', 'specs', 'devops', 'coding', 'architecture', 'security', 'cloudcost', 'doc-checker', 'ledger-matcher', 'mochi-bridge'] },
  { id: 'draft_doc', label: 'Draft a document', plain: 'Draft a BRD, spec, mockup or note', factors: f(0, 0, 0, 0, 0), agentIds: ['intake', 'requirements', 'uxui', 'specs', 'architecture', 'discovery', 'release-notes'] },
  { id: 'create_branch', label: 'Create a feature branch', slash: undefined, plain: 'Create a feature/ or fix/ branch from dev', factors: f(0, 0, 0, 0, 0), agentIds: ['devops'] },
  { id: 'run_sandbox_tests', label: 'Run tests in a sandbox', plain: 'Run tests against made-up data in a sandbox', factors: f(0, 0, 0, 0, 0), agentIds: ['testing'] },
  { id: 'file_jira_bug', label: 'File a JIRA bug', plain: 'File a bug with steps and evidence', factors: f(0, 0, 0, 0, 0), agentIds: ['intake', 'testing'] },
  { id: 'push_jira', label: 'Push stories to JIRA', plain: 'Create JIRA stories once H2 is approved (the gate already said yes)', factors: f(0, 0, 0, 0, 0), agentIds: ['specs'] },
  { id: 'push_branch', label: 'Push to the story branch', slash: '/agent push', plain: 'Push commits to its own story branch', factors: f(0, 0, 0, 0, 0), agentIds: ['coding'] },
  { id: 'rerun_failed_tests', label: 'Re-run failed tests', plain: 'Re-run tests that failed', factors: f(1, 0, 0, 1, 0), switchable: true, agentIds: ['testing'] },
  { id: 'restart_dev_service', label: 'Restart a dev service', plain: 'Restart a service in dev', factors: f(1, 0, 0, 1, 0), switchable: true, agentIds: ['devops'] },
  { id: 'autofix_lint', label: 'Auto-fix lint', plain: 'Fix formatting and lint on the story branch', factors: f(1, 0, 0, 0, 0), switchable: true, agentIds: ['coding'] },
  { id: 'redeploy_dev', label: 'Redeploy dev', plain: 'Redeploy the last good build to dev', factors: f(1, 1, 0, 1, 0), switchable: true, agentIds: ['devops'] },
  { id: 'merge_to_dev', label: 'Merge to dev', slash: '/agent push', plain: 'Merge the reviewed pull request into dev', factors: f(1, 1, 1, 1, 0), floor: 2, agentIds: ['devops'] },
  { id: 'promote_uat', label: 'Promote to UAT', slash: '/agent promote uat', plain: 'Promote dev to uat and deploy through the scan gate', factors: f(2, 1, 1, 1, 0), agentIds: ['devops'] },
  { id: 'db_change_dev_uat', label: 'Database change in dev or UAT', plain: 'Add an index or column in dev or UAT, with an undo script', factors: f(2, 1, 1, 1, 0), agentIds: ['db'] },
  { id: 'close_bug', label: 'Close a bug', plain: 'Close a JIRA bug after a passing retest', factors: f(1, 1, 1, 1, 0), floor: 2, agentIds: ['testing'] },
  { id: 'load_test_uat', label: 'Load test in UAT', plain: 'Run a k6 load test in UAT, off-hours', factors: f(2, 0, 0, 1, 1), agentIds: ['testing', 'performance'] },
  { id: 'dast_scan_uat', label: 'Outside-in scan of UAT', plain: 'Run OWASP ZAP against the UAT build', factors: f(2, 0, 0, 1, 0), agentIds: ['security'] },
  { id: 'prod_release', label: 'Release to production', slash: '/agent promote master', plain: 'Deploy to production through the scan gate', factors: f(3, 2, 1, 2, 0), agentIds: ['devops'] },
  { id: 'prod_rollback', label: 'Roll production back', plain: 'Redeploy the retagged rollback image', factors: f(3, 1, 1, 2, 0), switchable: true, agentIds: ['devops'] },
  { id: 'prod_schema_change', label: 'Production schema change', plain: 'Expand-migrate-contract change in production, with a tested undo', factors: f(3, 2, 1, 2, 0), agentIds: ['db'] },
  { id: 'touch_personal_data', label: 'Touch personal data', plain: 'Read or move student or employee data', factors: f(2, 2, 2, 2, 0), agentIds: ['batch-preparer'] },
  { id: 'sandbox_request', label: 'Raise a sandbox', slash: '/agent sandbox', plain: 'Raise an IT portal request for a test sandbox', factors: f(0, 1, 0, 1, 1), agentIds: ['devops', 'performance'] },
  { id: 'big_spend', label: 'Spend over ₹10,000', plain: 'Any single action that costs more than ₹10,000', factors: f(0, 1, 0, 1, 2), agentIds: ['devops', 'performance'] },
  { id: 'delete_prod_data', label: 'Delete production data', plain: 'Delete or drop data in production', factors: f(3, 3, 2, 2, 0), agentIds: [] },
  { id: 'iam_change', label: 'IAM, secret or network change', plain: 'Change an IAM policy, a secret or the network (IT portal only)', factors: f(3, 2, 3, 2, 0), ownerList: true, agentIds: [] },
  { id: 'security_exception', label: 'Security exception', plain: 'Ship with an accepted security finding', factors: f(3, 2, 0, 2, 0), ownerList: true, agentIds: [] },
  { id: 'disable_scan_gate', label: 'Switch off a scan gate', plain: 'Turn off Gitleaks, Semgrep or Trivy for a pipeline', factors: f(3, 1, 0, 2, 0), ownerList: true, agentIds: [] },
  { id: 'bulk_message_students', label: 'Bulk message students', plain: 'Send one message to many students or universities', factors: f(3, 3, 2, 3, 0), ownerList: true, agentIds: ['student-chaser'] },
  { id: 'new_integration', label: 'New outside integration', plain: 'Connect a new outside system', factors: f(3, 2, 2, 3, 1), ownerList: true, agentIds: [] },
];

export function commandById(id: string): Command | undefined {
  return COMMANDS.find((c) => c.id === id);
}

/** Watch and self-heal switches (Blueprint defaults, agreed 20 Nov). */
export const AUTO_FIXES: AutoFix[] = [
  { id: 'rollback_smoke', label: 'Roll back when the smoke test or /health fails after a deploy', undo: 'Redeploy that release', commandId: 'prod_rollback' },
  { id: 'rollback_errors', label: 'Roll back when errors or latency jump right after a deploy', undo: 'Redeploy that release', commandId: 'prod_rollback' },
  { id: 'retry_deploy', label: 'Retry a failed deploy once', undo: 'Cancel the retry', commandId: 'redeploy_dev' },
  { id: 'fix_branch', label: 'Draft a fix branch for HIGH or CRITICAL scan findings', undo: 'Close the fix branch', commandId: 'create_branch' },
  { id: 'bug_from_alarm', label: 'File a JIRA bug with logs for any alarm it can’t fix', undo: 'Close the bug', commandId: 'file_jira_bug' },
];

export const AUTO_FIX_DEFAULTS: Record<string, { dev: boolean; uat: boolean; master: boolean }> = {
  rollback_smoke: { dev: true, uat: true, master: true },
  rollback_errors: { dev: true, uat: true, master: false },
  retry_deploy: { dev: true, uat: true, master: false },
  fix_branch: { dev: true, uat: true, master: true },
  bug_from_alarm: { dev: true, uat: true, master: true },
};

export const ALWAYS_ON = [
  'Restart a stuck agent worker',
  'Park a job that fails three times (dead-letter queue) and tell the pipeline owner',
  'Close an expired sandbox through its IT portal request',
];
