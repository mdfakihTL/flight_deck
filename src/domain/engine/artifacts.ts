import type { Artifact, ArtifactKind, Lane, RequestItem, StepId } from '../types';

/** Artifacts each finished step produces (who wrote it, which lane owns it). */
const BY_STEP: Partial<Record<StepId, { kind: ArtifactKind; by: string; lane: Lane }[]>> = {
  intake: [{ kind: 'candidates', by: 'intake', lane: 'business' }],
  research: [{ kind: 'tdrf_item', by: 'requirements', lane: 'business' }],
  spec: [
    { kind: 'brd', by: 'specs', lane: 'business' },
    { kind: 'mockup', by: 'uxui', lane: 'business' },
    { kind: 'spec', by: 'specs', lane: 'build' },
    { kind: 'acceptance', by: 'specs', lane: 'business' },
    { kind: 'hidden_tests', by: 'testing', lane: 'test' },
    { kind: 'test_plan', by: 'specs', lane: 'test' },
  ],
  branch: [
    { kind: 'branch', by: 'devops', lane: 'build' },
    { kind: 'context_pack', by: 'devops', lane: 'build' },
  ],
  build: [
    { kind: 'code_diff', by: 'coding', lane: 'build' },
    { kind: 'agent_prompts', by: 'coding', lane: 'build' },
  ],
  h4: [{ kind: 'scan_summary', by: 'devops', lane: 'build' }],
  test: [
    { kind: 'test_report', by: 'testing', lane: 'test' },
    { kind: 'uat_guide', by: 'testing', lane: 'uat' },
  ],
  release: [
    { kind: 'rollback_point', by: 'devops', lane: 'build' },
    { kind: 'release_notes', by: 'devops', lane: 'build' },
  ],
};

export const ARTIFACT_LABELS: Record<ArtifactKind, string> = {
  candidates: 'What Intake found',
  tdrf_item: 'Request write-up',
  brd: 'BRD',
  mockup: 'Clickable mockup',
  spec: 'Tech spec (ui/ + api/)',
  acceptance: 'Acceptance criteria',
  hidden_tests: 'Hidden acceptance tests',
  test_plan: 'Test plan',
  context_pack: 'context.md (from the graph)',
  branch: 'Story branch + spec pack',
  code_diff: 'Code diff',
  agent_prompts: 'Coding agent’s prompts and reasoning',
  scan_summary: 'Scan summary (Gitleaks, Semgrep, Trivy)',
  test_report: 'Test evidence',
  uat_guide: '“How to check it” guide',
  release_notes: 'Release notes',
  rollback_point: 'Rollback point',
};

function slugOf(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);
}

export function branchName(r: Pick<RequestItem, 'title' | 'jiraKeys' | 'kind' | 'key'>): string {
  const key = (r.jiraKeys[0] ?? r.key).toLowerCase();
  return `${r.kind === 'bug' ? 'fix' : 'feature'}/${key}-${slugOf(r.title)}`;
}

function previewFor(kind: ArtifactKind, r: RequestItem): { preview: string; body: string } {
  const t = r.title;
  switch (kind) {
    case 'candidates':
      return { preview: `1 need found: “${t}”. Tag: new. Nothing like it in the feature catalogue.`, body: `Need: ${t}\nTag: new\nEvidence: no feature, open request or JIRA bug matches.` };
    case 'tdrf_item':
      return { preview: `Problem, research, suggested owner and size for “${t}”.`, body: `Problem\n  ${r.summary}\nImpacted projects\n  ${r.projects.join(', ')}\nSize guess\n  M (3–5 days)\nSuggested owner\n  Product owner for ${r.projects[0] ?? 'the product'}` };
    case 'brd':
      return { preview: 'Who, why, scope, out of scope. Readiness check 9/10 (8 needed).', body: `BRD: ${t}\n\nWho will use it, the problem and the goal, in and out of scope, Given/When/Then for every need, numbers instead of adjectives.\nReadiness check: 9 of 10 ✓` };
    case 'mockup':
      return { preview: 'Key screens, with empty, error and mobile states, on a preview link.', body: 'Preview link · 4 screens · empty, error and mobile states included.' };
    case 'spec':
      return { preview: 'Tech spec per component (ui/ and api/), following the DevOps standards.', body: 'ui/: screen changes and states\napi/: endpoints, validation, /health unchanged\nStandards: current base image, ARM64, no new tables or columns.' };
    case 'acceptance':
      return { preview: 'Given / When / Then for every need. Visible to everyone.', body: `Given a user who needs “${t}”\nWhen they use the new screen\nThen it works as the BRD says, in under 2 s.` };
    case 'hidden_tests':
      return { preview: 'Acceptance tests written from the BRD before any code. QA owns them.', body: 'tests/acceptance/*.feature · 6 scenarios · owned by QA (CODEOWNERS)\nThe build lane and the Coding agent never see these.' };
    case 'test_plan':
      return { preview: 'What runs in dev, UAT or a sandbox, and how load and security are checked.', body: 'dev: unit, smoke, functional, integration\nUAT: regression, load (k6, 2× normal), outside-in scan (ZAP)' };
    case 'context_pack':
      return { preview: 'Files to edit, tables (with cards), other writers, tests to keep green, the fence.', body: `# graph: ${r.projects[0] ?? 'project'} @ dev, synced\nEdit\n  files from the call chain\nTables (DDL + cards attached)\nKeep green\nFence\n  no new tables or columns ✓` };
    case 'branch':
      return { preview: `${branchName(r)} with .pipeline/${r.jiraKeys[0] ?? r.key}/ inside.`, body: `${branchName(r)}\n.pipeline/${r.jiraKeys[0] ?? r.key}/ prd.md · spec-ui.md · spec-api.md · acceptance.feature · unit-tests.md · test-plan.md · context.md · VERSION` };
    case 'code_diff':
      return { preview: '+214 −38 across 6 files, with unit tests.', body: 'api/: 3 files, ui/: 2 files, tests/unit: 1 file\nNo credentials · no new tables or columns · lint clean' };
    case 'agent_prompts':
      return { preview: 'The Coding agent’s plan, prompts and reasoning for this build.', body: 'Plan: read context.md → change service → add unit tests → run → push.\nPrompts and tool calls are kept for the build lane and audit only.' };
    case 'scan_summary':
      return { preview: 'Gitleaks ✓ · Semgrep ✓ · Trivy ✓. No HIGH or CRITICAL findings.', body: 'Gitleaks: 0 secrets\nSemgrep: 0 findings\nTrivy: 0 HIGH, 0 CRITICAL · SBOM attached' };
    case 'test_report':
      return { preview: 'All tests green in dev and UAT, with evidence for each run.', body: 'Unit ✓ · Smoke + /health ✓ · Functional ✓ · Hidden acceptance 6/6 ✓ · Regression ✓ · Load p95 +6% vs baseline ✓' };
    case 'uat_guide':
      return { preview: 'A short, plain “how to check it” guide for the business users.', body: `1. Open the UAT link.\n2. Try “${t}”.\n3. Check the result matches the mockup.\n4. Press Accept, or Found a problem.` };
    case 'release_notes':
      return { preview: `Live: ${t}. Rollback image kept.`, body: `What changed: ${t}\nWho it helps: ${r.summary}\nRollback: previous image retagged and archived.` };
    case 'rollback_point':
      return { preview: 'Running production image retagged before the deploy (ECR keeps 5) and archived.', body: 'Retagged: rollback-<date> · archived for 30 days · drill passed in UAT' };
    default:
      return { preview: '', body: '' };
  }
}

export function artifactsForStep(stepId: StepId, r: RequestItem, now: number, idFor: (n: number) => string): Artifact[] {
  const defs = BY_STEP[stepId] ?? [];
  const isWayA = stepId === 'build' && r.buildWay === 'A';
  return defs
    .filter((d) => !(isWayA && d.kind === 'agent_prompts'))
    .filter((d) => !r.artifacts.some((a) => a.kind === d.kind) || ['test_report', 'code_diff', 'spec', 'brd', 'mockup', 'scan_summary'].includes(d.kind))
    .map((d, i) => {
      const prior = r.artifacts.filter((a) => a.kind === d.kind).length;
      const { preview, body } = previewFor(d.kind, r);
      return {
        id: idFor(i),
        kind: d.kind,
        title: ARTIFACT_LABELS[d.kind],
        version: `v${prior + 1}`,
        by: isWayA && d.kind === 'code_diff' ? r.builderId ?? 'developer' : d.by,
        at: now,
        lane: d.lane,
        preview,
        body,
      };
    });
}
