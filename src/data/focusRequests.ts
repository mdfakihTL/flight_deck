import { KG_IDS, SEED_GRAPH } from '../domain/graph/seed';
import { contextPack, contextPackMarkdown } from '../domain/graph/queries';
import { DAY, HOUR, MINUTE } from '../domain/time';
import type { Artifact, ArtifactKind, CaseMessage, Lane, MsgType, RequestItem } from '../domain/types';

/**
 * The scripted requests of the guided demo. Each one waits at a different human gate,
 * so every role has something real to do the moment they switch persona.
 */

type M = [offsetMin: number, type: MsgType, from: string, to: string, text: string, tech?: string];

function msgs(prefix: string, base: number, rows: M[]): CaseMessage[] {
  return rows.map(([off, type, from, to, text, tech], i) => ({ id: `${prefix}-m${i + 1}`, at: base + off * MINUTE, type, from, to, text, tech }));
}

function art(prefix: string, kind: ArtifactKind, title: string, version: string, by: string, lane: Lane, at: number, preview: string, body: string): Artifact {
  return { id: `${prefix}-${kind}-${version}`, kind, title, version, by, at, lane, preview, body };
}

function base(id: string, key: string, t: number, p: Partial<RequestItem>): RequestItem {
  return {
    id, key, title: '', summary: '', kind: 'change', dept: 'tech', requesterId: '', channel: 'email', projects: [], priority: 'normal',
    createdAt: t, dueAt: t + 21 * DAY, stepId: 'h1', stepState: 'waiting', stepStartedAt: t, workLeft: 60, workPlanned: 60, stepCost: 0,
    status: 'tbd', approvals: [], jiraKeys: [], pipelineOn: true, touchedBy: [], cost: 0, tokens: 0, nightMinutes: 0, reworkCount: 0,
    messages: [], artifacts: [], focus: true, piiRedacted: 0, ...p,
  };
}

const HIDDEN_TESTS_1042 = `Feature: Fee reminders (hidden, owned by QA)
  Scenario: Reminder exactly 7 days before
    Given a learner with an instalment due on 25 Jan
    When the nightly job runs on 18 Jan
    Then one reminder is queued by email and app
  Scenario: No reminder after payment
    Given the instalment was paid on 17 Jan
    When the nightly job runs on 18 Jan
    Then no reminder is queued
  Scenario: Never by SMS
    Given SMS is out of scope (PO, 16 Jan)
    Then no SMS is ever queued
  …3 more (waiver, timezone edge at midnight IST, learner opted out)`;

export function focusRequests(t: number, keyOf: (n: number) => string): RequestItem[] {
  const out: RequestItem[] = [];

  // ---------------------------------------------------------------- H2: fee reminders (PO + tech lead)
  {
    const id = 'r-1042';
    const c = t - 3 * DAY - 16 * HOUR - 40 * MINUTE; // Thu ~4:10 PM
    const m = msgs(id, c, [
      [0, 'NOTE', 'asha', 'intake', 'Email: “Learners keep missing fee due dates. Can we remind them 7 days before? And please stop once they pay. Example learner Rahul, [phone removed].”', 'pii_shield: 1 phone number removed (E1)'],
      [1, 'HANDOFF', 'fc', 'intake', 'Hand-off: sort this message and check each need against what exists.'],
      [2, 'READBACK', 'intake', 'fc', 'Read back: one message; check the catalogue, open requests and JIRA bugs; don’t file anything Asha hasn’t confirmed.'],
      [2, 'CONFIRM', 'fc', 'intake', 'Go.'],
      [9, 'DONE', 'intake', 'asha', 'We found 1 thing: “Fee reminder 7 days before the due date”. Tag: new. Nothing like it in the catalogue.'],
      [62, 'DECISION', 'asha', 'fc', 'H0 · Picked: Fee reminder 7 days before the due date.'],
      [63, 'HANDOFF', 'fc', 'requirements', 'Hand-off: research and file TDRF-1042.'],
      [118, 'DONE', 'requirements', 'fc', 'TDRF-1042 written in TBD: problem in plain words, 3 similar past requests, owner Rohan Mehta, size M, impacted projects lms_portal + fees_api (the LMS calls the Fees API).'],
      [16 * 60 + 40, 'DECISION', 'rohan', 'fc', 'H1 · Open it — collections asked for this twice.'],
      [16 * 60 + 41, 'HANDOFF', 'fc', 'specs', 'Hand-off: write specs for TDRF-1042 (BRD, tech spec per component, tests first, acceptance, test plan).', 'type: HANDOFF\nid: msg-7f3a\ncase: TDRF-1042\nfrom: requirements-agent\nto: specs-architect-agent\ntask: write_specs\ninputs:\n  tdrf_doc: v3        # exact version, never "latest"\n  kb_snapshot: 2027-01-15T02:00\nprojects: [lms_portal, fees_api]\nacceptance:\n  - AC1: Learner gets a fee reminder 7 days before the due date\n  - AC2: Reminders stop once the fee is paid\nfence: [no_new_tables, no_new_columns, no_new_projects]'],
      [16 * 60 + 44, 'READBACK', 'specs', 'fc', 'Read back: PRD, tech spec for ui/ and api/, unit tests, acceptance scenarios, test plan. Won’t do: SMS channel, data migration. One question for the PO.', 'type: READBACK\nre: msg-7f3a\ncase: TDRF-1042\nwill_do: PRD, tech spec for ui/ and api/, unit tests, acceptance scenarios, test plan\ninputs_read:\n  tdrf_doc: v3      # matches the hand-off\n  kb_snapshot: 2027-01-15T02:00\nprojects: [lms_portal, fees_api]\nacceptance: [AC1, AC2]\nwill_not_do: [SMS channel, data migration]\nquestions:\n  - Is SMS in scope, or only email and app?   # goes to the PO'],
      [16 * 60 + 45, 'UNABLE', 'specs', 'rohan', 'Question for the product owner: is SMS in scope, or only email and app? This request waits; the agent carries on with others.'],
      [17 * 60 + 30, 'DECISION', 'rohan', 'specs', 'Answer: email and app only for now. SMS later.'],
      [17 * 60 + 31, 'CONFIRM', 'fc', 'specs', 'Readback matches and the question has a human answer. Go.'],
      [2 * 24 * 60 + 23 * 60, 'HANDOFF', 'fc', 'uxui', 'Hand-off: clickable mockup from BRD v3 (readiness 9/10).'],
      [2 * 24 * 60 + 23 * 60 + 2, 'READBACK', 'uxui', 'fc', 'Read back: reminder settings screen, email and app notification previews, empty, error and mobile states. Uses existing components only.'],
      [3 * 24 * 60 + 1 * 60, 'DONE', 'uxui', 'fc', 'Clickable mockup v2 on a preview link: 4 screens with empty, error and mobile states.'],
      [3 * 24 * 60 + 1 * 60 + 5, 'HANDOFF', 'fc', 'testing', 'Hand-off: write hidden acceptance tests from BRD v3, before any code.'],
      [3 * 24 * 60 + 2 * 60, 'DONE', 'testing', 'fc', '6 hidden acceptance scenarios written in tests/acceptance/, owned by QA. The build lane will never see them.'],
      [3 * 24 * 60 + 4 * 60, 'WORKING', 'specs', 'fc', 'Heartbeat: tech spec 80% done.'],
      [3 * 24 * 60 + 6 * 60 + 40, 'DONE', 'specs', 'fc', 'Done: BRD v3, tech spec v1 (ui/ + api/), unit tests to write first, acceptance criteria, test plan. Fence check ✓ (fee_schedules.due_date and paid_at exist).'],
      [3 * 24 * 60 + 6 * 60 + 41, 'ACK', 'fc', 'specs', 'Acknowledged. Status moved to Spec draft.'],
      [3 * 24 * 60 + 6 * 60 + 41, 'NOTE', 'fc', 'people', 'Gate H2 is open: waiting for Product owner + Tech lead.'],
    ]);
    const at = c + 3 * DAY + 7 * HOUR;
    out.push(base(id, keyOf(1042), t, {
      title: 'Fee reminder 7 days before the due date', summary: 'Learners miss fee due dates. Remind them by email and app 7 days before, and stop once they pay.',
      dept: 'ops', requesterId: 'asha', channel: 'email', projects: ['lms_portal', 'fees_api'], priority: 'high', createdAt: c, dueAt: t + 10 * DAY,
      stepId: 'h2', stepState: 'waiting', stepStartedAt: at, status: 'spec_draft', workLeft: 90, workPlanned: 90,
      touchedBy: ['asha', 'rohan'], cost: 236, tokens: 1_348_000, nightMinutes: 410, piiRedacted: 1, messages: m,
      artifacts: [
        art(id, 'candidates', 'What Intake found', 'v1', 'intake', 'business', c + 9 * MINUTE, '1 need: “Fee reminder 7 days before the due date”. Tag: new.', 'Need: fee reminder 7 days before the due date\nTag: new\nEvidence: no feature, open request or JIRA bug matches.'),
        art(id, 'tdrf_item', 'Request write-up', 'v3', 'requirements', 'business', c + 2 * HOUR, 'Problem, 3 similar past requests, owner, size M, two impacted projects.', 'Problem\n  Learners miss instalment due dates; collections chase them by phone.\nResearch\n  TDRF-0712 (SMS reminders, closed 2025: cost), TDRF-0844 (payment page), TDRF-0990 (Fees API retries)\nImpacted projects\n  lms_portal (settings screen) calls fees_api (reminder job) — shared API\nSize guess\n  M (3–5 days)\nOwner\n  Rohan Mehta (Learner apps)'),
        art(id, 'brd', 'BRD', 'v3', 'specs', 'business', at, 'Who, why, scope, out of scope. Readiness check 9/10 (8 needed).', 'Users: learners with instalments; collections team\nGoal: fewer missed due dates (baseline to measure: 31% paid late)\nIn scope: email + app reminder 7 days before; stop once paid\nOut of scope: SMS (PO, 16 Jan), data migration\nNeeds with Given/When/Then: AC1–AC3\nNumbers: job finishes in under 10 min for 2 lakh instalments\nReadiness check: 9 of 10 ✓ (missing: who signs off for Finance)'),
        art(id, 'mockup', 'Clickable mockup', 'v2', 'uxui', 'business', c + 3 * DAY + 1 * HOUR, 'Settings screen, email and app previews, with empty, error and mobile states.', 'Preview link · 4 screens\n1. Reminder settings (learner) 2. Email preview 3. App notification 4. Error: no instalments\nRevisions: 1 (v1 → v2: Rohan asked for the amount in the subject line)'),
        art(id, 'spec', 'Tech spec (ui/ + api/)', 'v1', 'specs', 'build', at, 'ui/: settings toggle. api/: nightly job in fees_api using fee_schedules.due_date and paid_at.', 'ui/ (lms_portal): ReminderSettings toggle, calls POST /fees/reminders/preview\napi/ (fees_api): FeeReminderJob.run nightly 02:00 IST; idempotency key per instalment (approved lesson)\nStandards: node:22-alpine ARM64, /health unchanged, no new tables or columns'),
        art(id, 'acceptance', 'Acceptance criteria', 'v1', 'specs', 'business', at, 'AC1 reminder 7 days before · AC2 stops once paid · AC3 never by SMS.', 'AC1 Given an instalment due in 7 days, when the nightly job runs, then the learner gets one email and one app reminder.\nAC2 Given the instalment is paid, then no reminder is sent.\nAC3 Given any learner, then no SMS is sent.'),
        art(id, 'hidden_tests', 'Hidden acceptance tests', 'v1', 'testing', 'test', c + 3 * DAY + 2 * HOUR, '6 scenarios written from the BRD before code. Owned by QA.', HIDDEN_TESTS_1042),
        art(id, 'test_plan', 'Test plan', 'v1', 'specs', 'test', at, 'dev: unit, functional, integration across lms_portal + fees_api. UAT: regression, load at 2×.', 'dev: unit, smoke + /health, functional, integration (two repos)\nUAT: regression, load (k6, 2× normal, p95 within 20%), outside-in scan'),
      ],
    }));
  }

  // ---------------------------------------------------------------- H3: snooze a reminder (developer chooses; /agent build)
  {
    const id = 'r-1036';
    const c = t - 6 * DAY - 2 * HOUR;
    const pack = contextPack(SEED_GRAPH, KG_IDS.remindersEndpoint, 'build');
    const md = contextPackMarkdown(pack, '# graph: crm_portal @ dev 4be21c9, synced\nSpec\n  CRM-231 tech spec v3  # approved, never “latest”\n');
    const m = msgs(id, c, [
      [0, 'NOTE', 'priya', 'intake', 'Google Chat: “Counsellors need to snooze a lead reminder to later today or tomorrow instead of deleting it.”'],
      [8, 'DONE', 'intake', 'priya', 'We found 1 thing: snooze a reminder. Tag: new.'],
      [40, 'DECISION', 'priya', 'fc', 'H0 · Picked.'],
      [95, 'DONE', 'requirements', 'fc', 'TDRF-1036 written: problem, research, owner Kiran Reddy (CRM), size S, project crm_portal.'],
      [26 * 60, 'DECISION', 'kiran', 'fc', 'H1 · Open it.'],
      [2 * 24 * 60, 'DONE', 'specs', 'fc', 'BRD v3, tech spec v3, acceptance criteria, test plan. Uses lead_activities.due_at (exists) — fence ✓.'],
      [2 * 24 * 60 + 30, 'DONE', 'uxui', 'fc', 'Mockup v1: snooze menu (1 h, 3 h, tomorrow 10 AM) on the reminder card.'],
      [3 * 24 * 60 + 2 * 60, 'DECISION', 'kiran', 'fc', 'H2 · Product owner: Approve.'],
      [3 * 24 * 60 + 5 * 60, 'DECISION', 'farah', 'fc', 'H2 · Tech lead: Approve. Assigned to Kabir Rao.'],
      [3 * 24 * 60 + 5 * 60 + 1, 'NOTE', 'specs', 'fc', 'Pushed to JIRA after approval: CRM-231, linked to TDRF-1036 and naming spec v3.'],
      [3 * 24 * 60 + 5 * 60 + 9, 'DONE', 'devops', 'fc', 'Created feature/crm-231-snooze-reminder from dev and committed .pipeline/CRM-231/ with context.md from the project graph.'],
      [3 * 24 * 60 + 5 * 60 + 10, 'NOTE', 'fc', 'people', 'Gate H3 is open: waiting for the developer to choose Way A or Way B.'],
    ]);
    const at = c + 3 * DAY + 5 * HOUR;
    out.push(base(id, keyOf(1036), t, {
      title: 'Let the lead owner snooze a reminder', summary: 'Counsellors need to snooze a lead reminder instead of deleting it.',
      dept: 'admissions', requesterId: 'priya', channel: 'gchat', projects: ['crm_portal'], priority: 'normal', createdAt: c, dueAt: t + 6 * DAY,
      stepId: 'h3', stepState: 'waiting', stepStartedAt: at + 10 * MINUTE, status: 'branch_ready', jiraKeys: ['CRM-231'], branch: 'feature/crm-231-snooze-reminder',
      touchedBy: ['priya', 'kiran', 'farah'], cost: 198, tokens: 1_131_000, nightMinutes: 260, messages: m,
      artifacts: [
        art(id, 'brd', 'BRD', 'v3', 'specs', 'business', at, 'Snooze to 1 h, 3 h or tomorrow 10 AM; one open reminder per lead.', 'Users: counsellors\nGoal: fewer lost follow-ups\nNeeds: snooze options; snoozed reminder keeps its history\nOut of scope: recurring reminders'),
        art(id, 'mockup', 'Clickable mockup', 'v1', 'uxui', 'business', at, 'Snooze menu on the reminder card.', 'Preview link · reminder card with a snooze menu · mobile state'),
        art(id, 'spec', 'Tech spec (ui/ + api/)', 'v3', 'specs', 'build', at, 'Add LeadReminderService.snooze(); UI menu on ReminderPanel; due_at stays UTC.', 'api/: LeadReminderService.snooze(id, until) updates lead_activities.due_at via ActivityService\nui/: ReminderPanel snooze menu\nKeep: one open reminder per lead (proposed rule, confirmed by PO)'),
        art(id, 'acceptance', 'Acceptance criteria', 'v1', 'specs', 'business', at, 'Snoozed reminder moves to the new time and keeps its history.', 'AC1 Given an open reminder, when snoozed for 3 h, then due_at moves 3 h later in the owner’s timezone.\nAC2 Then there is still one open reminder for the lead.'),
        art(id, 'hidden_tests', 'Hidden acceptance tests', 'v1', 'testing', 'test', at, '5 scenarios written from the BRD. Owned by QA.', 'Feature: Snooze (hidden)\n  Scenario: snooze keeps one open reminder\n  Scenario: snooze across midnight IST stores UTC\n  …3 more'),
        art(id, 'test_plan', 'Test plan', 'v1', 'specs', 'test', at, 'Unit + functional in dev; regression in UAT.', 'dev: unit, functional, smoke\nUAT: regression'),
        art(id, 'branch', 'Story branch + spec pack', 'v1', 'devops', 'build', at + 9 * MINUTE, 'feature/crm-231-snooze-reminder with .pipeline/CRM-231/ inside.', 'feature/crm-231-snooze-reminder\n.pipeline/CRM-231/ prd.md · spec-ui.md · spec-api.md · acceptance.feature · unit-tests.md · test-plan.md · context.md · VERSION (v3 · approved by PO + tech lead)'),
        art(id, 'context_pack', 'context.md (from the graph)', 'v1', 'devops', 'build', at + 9 * MINUTE, 'Edit 3 symbols; writes lead_activities; careful: ActivityImportJob also writes due_at.', md),
      ],
    }));
  }

  // ---------------------------------------------------------------- H1: bulk upload (PO triage, duplicate found)
  {
    const id = 'r-1051';
    const c = t - 1 * DAY - 14 * HOUR;
    const m = msgs(id, c, [
      [0, 'NOTE', 'asha', 'intake', 'Request app: “Let students upload all enrolment documents in one go, not one by one.”'],
      [7, 'DONE', 'intake', 'asha', 'We found 1 thing. Tag: new (a similar request was closed in Aug 2026).'],
      [30, 'DECISION', 'asha', 'fc', 'H0 · Picked.'],
      [31, 'HANDOFF', 'fc', 'requirements', 'Hand-off: research and file TDRF-1051.'],
      [5 * 60, 'DONE', 'requirements', 'fc', 'TDRF-1051 in TBD. Possible duplicate: TDRF-0987 “Upload many documents at once” (82% similar), closed in Aug 2026 because universities didn’t accept bulk files. Since then 3 universities accept a zip. Owner suggested: Rohan Mehta.'],
      [5 * 60 + 1, 'NOTE', 'fc', 'people', 'Gate H1 is open: waiting for the product owner.'],
    ]);
    out.push(base(id, keyOf(1051), t, {
      title: 'Bulk upload of enrolment documents', summary: 'Students upload documents one by one; let them upload all at once.',
      dept: 'ops', requesterId: 'asha', channel: 'request_app', projects: ['enrolment_ops'], priority: 'normal', createdAt: c, dueAt: t + 20 * DAY,
      stepId: 'h1', stepState: 'waiting', stepStartedAt: c + 5 * HOUR, status: 'tbd', touchedBy: ['asha'], cost: 61, tokens: 350_000, nightMinutes: 290, messages: m,
      artifacts: [
        art(id, 'candidates', 'What Intake found', 'v1', 'intake', 'business', c + 7 * MINUTE, '1 need. Tag: new.', 'Need: bulk upload of enrolment documents'),
        art(id, 'tdrf_item', 'Request write-up', 'v1', 'requirements', 'business', c + 5 * HOUR, 'Likely duplicate of TDRF-0987 (82%), but the reason it was closed has changed.', 'Problem\n  Students upload 6–9 documents one by one; 18% abandon.\nPossible duplicate\n  TDRF-0987 “Upload many documents at once”, 82% similar, closed Aug 2026: universities didn’t accept bulk files.\nWhat changed\n  3 universities now accept a zip (from the doc library).\nSuggested\n  Open it, linked to TDRF-0987, or merge.'),
      ],
    }));
  }

  // ---------------------------------------------------------------- H4: certificate PDF (built by Kabir with the Coding agent)
  {
    const id = 'r-1023';
    const c = t - 9 * DAY;
    const m = msgs(id, c, [
      [0, 'NOTE', 'lata', 'intake', 'Email: “Learners keep asking support for their course certificate. Can they download it as a PDF?”'],
      [3 * 24 * 60, 'DONE', 'specs', 'fc', 'Specs, mockup and hidden tests done. H2 approved by Rohan (PO) and Farah (tech lead).'],
      [5 * 24 * 60, 'DONE', 'devops', 'fc', 'Branch feature/lms-298-certificate-pdf ready with the spec pack.'],
      [5 * 24 * 60 + 60, 'COMMAND', 'kabir', 'coding', '/agent build'],
      [5 * 24 * 60 + 61, 'READBACK', 'coding', 'kabir', 'I will change CertificateController and the certificate view, add unit tests, push to the story branch. Won’t touch other branches or the schema.'],
      [5 * 24 * 60 + 64, 'COMMAND', 'kabir', 'coding', '/confirm'],
      [5 * 24 * 60 + 65, 'HANDOFF', 'fc', 'coding', 'Hand-off confirmed: short-lived workspace, story branch only, no production access.'],
      [5 * 24 * 60 + 4 * 60, 'DONE', 'coding', 'fc', 'Pushed 4 commits to feature/lms-298-certificate-pdf and opened the pull request. Unit tests 14/14 ✓.'],
      [5 * 24 * 60 + 4 * 60 + 12, 'DONE', 'devops', 'fc', 'Pre-merge checks: 18-item checklist (11 ✓ by agents, 6 flagged for the reviewer). Trivy on the branch build: 1 HIGH (node:18 end-of-life). Fix drafted on fix/lms-298-base-image.'],
      [5 * 24 * 60 + 4 * 60 + 13, 'NOTE', 'fc', 'people', 'Gate H4 is open: waiting for a reviewer who is not the author.'],
    ]);
    const at = c + 5 * DAY + 4 * HOUR;
    out.push(base(id, keyOf(1023), t, {
      title: 'Download course certificate as PDF', summary: 'Learners ask support for certificates; let them download a PDF themselves.',
      dept: 'support', requesterId: 'lata', channel: 'email', projects: ['lms_portal'], priority: 'normal', createdAt: c, dueAt: t + 3 * DAY,
      stepId: 'h4', stepState: 'waiting', stepStartedAt: at + 13 * MINUTE, status: 'in_review', jiraKeys: ['LMS-298'], branch: 'feature/lms-298-certificate-pdf',
      builderId: 'kabir', buildWay: 'B', touchedBy: ['lata', 'rohan', 'farah', 'kabir'], cost: 311, tokens: 1_777_000, nightMinutes: 520, messages: m,
      artifacts: [
        art(id, 'brd', 'BRD', 'v2', 'specs', 'business', c + 3 * DAY, 'Download a certificate PDF from My Courses once the course is complete.', 'Users: learners who completed a course\nNeeds: PDF download, QR verify link\nNumbers: PDF ready in under 3 s'),
        art(id, 'mockup', 'Clickable mockup', 'v1', 'uxui', 'business', c + 3 * DAY, 'Download button on the completed course card.', 'Preview link · course card · certificate preview · mobile'),
        art(id, 'spec', 'Tech spec (ui/ + api/)', 'v2', 'specs', 'build', c + 3 * DAY, 'GET /certificates/{course}/pdf; render server-side; cache 24 h.', 'api/: CertificateController.pdf, renderer\nui/: download button\nStandards: /health unchanged, ARM64 image'),
        art(id, 'hidden_tests', 'Hidden acceptance tests', 'v1', 'testing', 'test', c + 3 * DAY, '4 scenarios from the BRD. Owned by QA.', 'Feature: Certificate PDF (hidden)\n  Scenario: incomplete course gets no download\n  Scenario: QR link verifies the certificate\n  …2 more'),
        art(id, 'code_diff', 'Code diff', 'v1', 'coding', 'build', at, '+188 −21 across 5 files, with 14 unit tests.', 'api/certificates/CertificateController.php  +72\napi/certificates/PdfRenderer.php  +61\nui/courses/CourseCard.tsx  +29 −21\ntests/unit/CertificateControllerTest.php  +26\nNo credentials · no schema change · lint clean'),
        art(id, 'agent_prompts', 'Coding agent’s prompts and reasoning', 'v1', 'coding', 'build', at, 'Plan, prompts and tool calls for this build (build lane and audit only).', 'Plan\n  1. Read .pipeline/LMS-298/context.md\n  2. Add CertificateController.pdf, reuse PdfRenderer from invoices (similar_feature)\n  3. Unit tests first from unit-tests.md\n  4. Run tests, push\nTool calls\n  get_table(certificates) · similar_feature("pdf download") · tests_for(CertificateController)\nNote: acceptance tests are hidden from this agent by design.'),
        art(id, 'scan_summary', 'Pre-merge checks', 'v1', 'devops', 'build', at + 12 * MINUTE, 'Checklist: 11 ✓, 6 flagged. Trivy: 1 HIGH (node:18 end-of-life) → fix drafted.', 'Standards checklist (18 items): 11 checked ✓, 6 flagged for the reviewer (root files, reference/, temp files…), 1 for a person\nGitleaks: 0 secrets ✓\nSemgrep: 0 findings ✓\nTrivy: 1 HIGH — base image node:18 is end-of-life\n  → fix drafted on fix/lms-298-base-image (node:22-alpine, ARM64)\nApproval must be against build #418 (current) — older notifications will be flagged'),
      ],
    }));
  }

  // ---------------------------------------------------------------- H5: refund status (QA + requester accept in UAT)
  {
    const id = 'r-1029';
    const c = t - 14 * DAY;
    const m = msgs(id, c, [
      [0, 'NOTE', 'asha', 'intake', 'Email: “Learners call us daily asking where their refund is. Can they see the status themselves?”'],
      [4 * 24 * 60, 'DONE', 'specs', 'fc', 'Specs, mockup and hidden tests approved at H2 (Rohan + Farah).'],
      [9 * 24 * 60, 'DONE', 'devops', 'fc', 'Reviewed by Kabir (H4), merged; scans clean; deployed to dev.'],
      [12 * 24 * 60, 'DONE', 'testing', 'fc', 'dev: functional 21/21 ✓, hidden acceptance 7/7 ✓, integration (lms_portal ↔ fees_api) ✓. Promoted to UAT by Aditya (L2 approved by Ishita).'],
      [13 * 24 * 60 + 2 * 60, 'DONE', 'testing', 'fc', 'UAT: regression 214/214 ✓, load at 2× p95 +7% ✓, outside-in scan: 0 HIGH ✓. “How to check it” guide written for Asha.'],
      [13 * 24 * 60 + 2 * 60 + 1, 'NOTE', 'fc', 'people', 'Gate H5 is open: waiting for QA + Requester.'],
    ]);
    const at = c + 13 * DAY + 2 * HOUR;
    out.push(base(id, keyOf(1029), t, {
      title: 'Refund status page for learners', summary: 'Learners call operations for refund status; show it in the app.',
      dept: 'ops', requesterId: 'asha', channel: 'email', projects: ['lms_portal', 'fees_api'], priority: 'high', createdAt: c, dueAt: t + 2 * DAY,
      stepId: 'h5', stepState: 'waiting', stepStartedAt: at, status: 'in_uat', jiraKeys: ['LMS-290', 'FEE-112'], branch: 'feature/lms-290-refund-status',
      builderId: 'aditya', buildWay: 'A', touchedBy: ['asha', 'rohan', 'farah', 'aditya', 'kabir'], cost: 347, tokens: 1_983_000, nightMinutes: 640, messages: m,
      artifacts: [
        art(id, 'brd', 'BRD', 'v2', 'specs', 'business', c + 4 * DAY, 'Refund status with 4 stages, visible in My Payments.', 'Stages: requested → approved → sent to bank → credited'),
        art(id, 'mockup', 'Clickable mockup', 'v2', 'uxui', 'business', c + 4 * DAY, 'Refund tracker card with 4 stages.', 'Preview link · tracker card · empty state · mobile'),
        art(id, 'hidden_tests', 'Hidden acceptance tests', 'v1', 'testing', 'test', c + 4 * DAY, '7 scenarios from the BRD. Owned by QA. All passing.', 'Feature: Refund status (hidden)\n  7 scenarios · 7/7 passing in UAT'),
        art(id, 'scan_summary', 'Scan summary (Gitleaks, Semgrep, Trivy)', 'v1', 'devops', 'build', c + 9 * DAY, 'Gitleaks ✓ · Semgrep ✓ · Trivy ✓ · SBOM attached.', 'Gitleaks 0 · Semgrep 0 · Trivy 0 HIGH / 0 CRITICAL · SBOM attached'),
        art(id, 'test_report', 'Test evidence', 'v2', 'testing', 'test', at, 'Regression 214/214 ✓, load p95 +7% ✓, outside-in scan 0 HIGH ✓.', 'dev: functional 21/21 · hidden acceptance 7/7 · integration ✓\nUAT: regression 214/214 · k6 at 2× p95 438 ms (+7%) · errors 0.1% · ZAP 0 HIGH'),
        art(id, 'uat_guide', '“How to check it” guide', 'v1', 'testing', 'uat', at, '4 plain steps for Asha, with what she should see.', '1. Open the UAT link and sign in as the test learner “Demo Learner 12”.\n2. Go to My Payments → Refunds.\n3. You should see the refund at “Sent to bank”, with the date.\n4. Matches the mockup? Press Accept. If not, press Found a problem and say what’s different.'),
      ],
    }));
  }

  // ---------------------------------------------------------------- H6: counsellor dashboard (manager says yes; L3)
  {
    const id = 'r-1017';
    const c = t - 20 * DAY;
    const m = msgs(id, c, [
      [0, 'NOTE', 'priya', 'intake', 'Meeting notes: “Counsellors want a dashboard of today’s callbacks.”'],
      [6 * 24 * 60, 'DONE', 'specs', 'fc', 'Approved at H2 by Kiran (PO) and Farah (tech lead).'],
      [12 * 24 * 60, 'DONE', 'devops', 'fc', 'Reviewed by Aditya (H4), merged, scans clean.'],
      [17 * 24 * 60, 'DECISION', 'ishita', 'fc', 'H5 · QA: Accept — evidence complete.'],
      [17 * 24 * 60 + 60, 'DECISION', 'priya', 'fc', 'H5 · Requester: Accept — exactly what we asked for.'],
      [19 * 24 * 60 + 23 * 60, 'NOTE', 'devops', 'fc', 'Release ledger row drafted: CRM-226 · commit 9e1c4aa · image sha256:4f…c2 · migration none · flag callbacks_widget=off (ships dark). Rollback image will be retagged before deploy.'],
      [19 * 24 * 60 + 23 * 60 + 30, 'DECISION', 'kabir', 'fc', 'H6 · Developer: Release — talked to Vikram this morning.'],
      [19 * 24 * 60 + 23 * 60 + 31, 'NOTE', 'fc', 'people', 'Gate H6 needs the manager’s yes (L3: production).'],
    ]);
    out.push(base(id, keyOf(1017), t, {
      title: 'Counsellor dashboard: today’s callbacks', summary: 'One screen with every callback due today, by counsellor.',
      dept: 'admissions', requesterId: 'priya', channel: 'meeting_notes', projects: ['crm_portal'], priority: 'high', createdAt: c, dueAt: t + 1 * DAY,
      stepId: 'h6', stepState: 'waiting', stepStartedAt: c + 19 * DAY + 23 * HOUR, status: 'accepted', jiraKeys: ['CRM-226'], branch: 'feature/crm-226-callbacks-dashboard',
      builderId: 'kabir', buildWay: 'A', touchedBy: ['priya', 'kiran', 'farah', 'kabir', 'aditya', 'ishita'], cost: 289, tokens: 1_651_000, nightMinutes: 700, messages: m,
      approvals: [{ signatureKey: 'dev', personaId: 'kabir', role: 'developer', at: c + 19 * DAY + 23 * HOUR + 30 * MINUTE, choice: 'Release' }],
      artifacts: [
        art(id, 'test_report', 'Test evidence', 'v3', 'testing', 'test', c + 16 * DAY, 'All green in UAT, including the rollback drill (N → N−1 → smoke ✓).', 'UAT regression 198/198 · load ✓ · ZAP 0 HIGH · rollback drill ✓'),
        art(id, 'uat_guide', '“How to check it” guide', 'v1', 'testing', 'uat', c + 16 * DAY, 'Accepted by QA and the requester.', 'Accepted 17 days after the request.'),
        art(id, 'scan_summary', 'Scan summary (Gitleaks, Semgrep, Trivy)', 'v2', 'devops', 'build', c + 12 * DAY, 'Clean on build #402.', 'Gitleaks 0 · Semgrep 0 · Trivy 0 HIGH'),
      ],
    }));
  }

  // ---------------------------------------------------------------- H0: Asha's Google Chat message, just in
  {
    const id = 'r-1060';
    const c = t - 9 * MINUTE;
    const m = msgs(id, c, [
      [0, 'NOTE', 'asha', 'intake', 'Google Chat: “Hi! Three things: 1) the attendance report should show the batch code 2) can learners download the fee receipt again? 3) counsellors want to mark a lead as call later.”'],
      [1, 'HANDOFF', 'fc', 'intake', 'Hand-off: sort this message and check each need against what exists.'],
      [2, 'READBACK', 'intake', 'fc', 'Read back: 3 needs; check each against the catalogue, open requests and JIRA bugs.'],
      [2, 'CONFIRM', 'fc', 'intake', 'Go.'],
      [6, 'DONE', 'intake', 'asha', 'We found 3 things in your message. Tick the ones to take up.'],
      [6, 'NOTE', 'fc', 'people', 'Gate H0 is open: waiting for the requester.'],
    ]);
    out.push(base(id, keyOf(1060), t, {
      title: 'Show batch code on the attendance report', summary: 'Three asks in one Google Chat message.',
      dept: 'ops', requesterId: 'asha', channel: 'gchat', projects: ['lms_portal'], priority: 'normal', createdAt: c, dueAt: t + 21 * DAY,
      stepId: 'h0', stepState: 'waiting', stepStartedAt: c + 6 * MINUTE, status: 'captured', touchedBy: ['asha'], cost: 21, tokens: 120_000, messages: m,
      candidates: [
        { id: `${id}-c1`, text: 'The attendance report should show the batch code', tag: 'new', evidence: 'Nothing like this in the feature catalogue, open requests or JIRA bugs.', picked: true },
        { id: `${id}-c2`, text: 'Learners can download the fee receipt again', tag: 'exists', evidence: 'Already live since Oct 2026: Payments → Receipts → Download. Link sent to you.', picked: false },
        { id: `${id}-c3`, text: 'Counsellors can mark a lead as call later', tag: 'requested', evidence: 'Very close to TDRF-1036 / CRM-231 “Let the lead owner snooze a reminder” (Priya Sharma). You can join it.', picked: false },
      ],
      artifacts: [art(id, 'candidates', 'What Intake found', 'v1', 'intake', 'business', c + 6 * MINUTE, '3 needs: 1 new, 1 already exists, 1 already requested.', '1. Batch code on attendance report — new\n2. Re-download fee receipt — exists (link)\n3. Mark a lead as call later — already requested (CRM-231)')],
    }));
  }

  // ---------------------------------------------------------------- Build: the Coding agent asks the developer (UNABLE)
  {
    const id = 'r-1047';
    const c = t - 5 * DAY;
    const m = msgs(id, c, [
      [0, 'NOTE', 'priya', 'intake', 'Email: “Export leads to Excel with the same filters as the list.”'],
      [3 * 24 * 60, 'DONE', 'devops', 'fc', 'Branch feature/crm-228-lead-export ready with the spec pack.'],
      [4 * 24 * 60 + 18 * 60, 'COMMAND', 'kabir', 'coding', '/agent build'],
      [4 * 24 * 60 + 18 * 60 + 2, 'COMMAND', 'kabir', 'coding', '/confirm'],
      [4 * 24 * 60 + 20 * 60, 'WORKING', 'coding', 'fc', 'Heartbeat: 45% done (export service and filters).'],
      [4 * 24 * 60 + 21 * 60 + 10, 'UNABLE', 'coding', 'kabir', 'Question for the developer: the spec says “export all leads”. Should the export include archived leads (is_deleted = true)? This request waits; I carry on with other work.', 'type: UNABLE\ncase: TDRF-1047\nfield: scope.archived\nasked_to: developer\noptions: [active_only, include_archived]'],
    ]);
    out.push(base(id, keyOf(1047), t, {
      title: 'Export leads to Excel with filters', summary: 'Counsellor leads export with the same filters as the list.',
      dept: 'admissions', requesterId: 'priya', channel: 'email', projects: ['crm_portal'], priority: 'normal', createdAt: c, dueAt: t + 4 * DAY,
      stepId: 'build', stepState: 'question', stepStartedAt: c + 4 * DAY + 18 * HOUR, status: 'in_build', jiraKeys: ['CRM-228'], branch: 'feature/crm-228-lead-export',
      builderId: 'kabir', buildWay: 'B', touchedBy: ['priya', 'kiran', 'farah', 'kabir'], workLeft: 70, workPlanned: 150, stepCost: 96,
      cost: 224, tokens: 1_280_000, nightMinutes: 330, messages: m,
      question: { fromAgentId: 'coding', toRole: 'developer', text: 'The spec says “export all leads”. Should the export include archived leads (is_deleted = true)?', options: ['Active leads only', 'Include archived'], askedAt: c + 4 * DAY + 21 * HOUR + 10 * MINUTE },
      artifacts: [
        art(id, 'spec', 'Tech spec (ui/ + api/)', 'v1', 'specs', 'build', c + 2 * DAY, 'Export with list filters; masked phone numbers (table card rule).', 'api/: LeadExportService using the masked view\nui/: Export button on the leads list'),
        art(id, 'hidden_tests', 'Hidden acceptance tests', 'v1', 'testing', 'test', c + 2 * DAY, '5 scenarios. Owned by QA.', 'Feature: Lead export (hidden)\n  Scenario: phone numbers are masked\n  …4 more'),
      ],
    }));
  }

  // ---------------------------------------------------------------- Test: attendance export (waiting for an L2 promote)
  {
    const id = 'r-1033';
    const c = t - 8 * DAY;
    const m = msgs(id, c, [
      [0, 'NOTE', 'lata', 'intake', 'Request app: “Batch-wise attendance export for centre managers.”'],
      [6 * 24 * 60, 'DONE', 'devops', 'fc', 'Merged to dev after Kabir’s review (H4). Scans clean.'],
      [7 * 24 * 60 + 22 * 60, 'DONE', 'testing', 'fc', 'dev: functional 12/12 ✓, hidden acceptance 4/4 ✓, smoke ✓. Ready to promote to UAT.'],
      [7 * 24 * 60 + 22 * 60 + 1, 'NOTE', 'devops', 'fc', 'Asked for L2: promote LMS-305 to UAT. Needs a developer or QA who is not the author (Aditya).'],
    ]);
    out.push(base(id, keyOf(1033), t, {
      title: 'Batch-wise attendance export', summary: 'Centre managers export attendance per batch.',
      dept: 'support', requesterId: 'lata', channel: 'request_app', projects: ['lms_portal'], priority: 'normal', createdAt: c, dueAt: t + 5 * DAY,
      stepId: 'test', stepState: 'hold', holdReason: 'Waiting for an L2 approval: promote to UAT', stepStartedAt: c + 6 * DAY, status: 'in_dev', jiraKeys: ['LMS-305'], branch: 'feature/lms-305-attendance-export',
      builderId: 'aditya', buildWay: 'A', touchedBy: ['lata', 'rohan', 'farah', 'aditya', 'kabir'], workLeft: 0, workPlanned: 120, stepCost: 0,
      cost: 268, tokens: 1_530_000, nightMinutes: 450, messages: m,
      artifacts: [
        art(id, 'test_report', 'Test evidence', 'v1', 'testing', 'test', c + 7 * DAY + 22 * HOUR, 'dev: functional 12/12 ✓, hidden acceptance 4/4 ✓, smoke ✓.', 'Evidence: screenshots, logs, timings attached.'),
        art(id, 'hidden_tests', 'Hidden acceptance tests', 'v1', 'testing', 'test', c + 3 * DAY, '4 scenarios. Owned by QA.', 'Feature: Attendance export (hidden) · 4 scenarios'),
      ],
    }));
  }

  // ---------------------------------------------------------------- Spec: the team's Architecture Agent interviews the tech lead
  {
    const id = 'r-1065';
    const c = t - 2 * DAY - 3 * HOUR;
    const m = msgs(id, c, [
      [0, 'NOTE', 'lata', 'intake', 'Email: “Learners should book their exam centre and slot online instead of calling us.”'],
      [9, 'DONE', 'intake', 'lata', 'We found 1 thing: online exam-centre booking. Tag: new.'],
      [50, 'DECISION', 'lata', 'fc', 'H0 · Picked.'],
      [4 * 60, 'DONE', 'requirements', 'fc', 'TDRF-1065 written: 300 centres, about 50,000 bookings in exam season. A new app with new tables, so it breaks the pilot fence.'],
      [26 * 60, 'DECISION', 'rohan', 'fc', 'H1 · Open it — marked “Needs architect”.'],
      [26 * 60 + 2, 'HANDOFF', 'fc', 'architecture', 'Hand-off: architecture for a new app (Needs architect). Trial run: the tech lead decides; nothing is built from it in the pilot.'],
      [26 * 60 + 20, 'DONE', 'architecture', 'fc', 'Digest done: 14 facts [stated], 5 [inferred]; flags: minors may book (children’s data), Aadhaar must not be stored in full. 13 catalogue decisions skipped (decided or not relevant).'],
      [27 * 60, 'DECISION', 'farah', 'architecture', 'Round 1 · A Context: Peak load 2× normal in exam season (recommended) · Team of 6 · Live in 4 months.'],
      [24 * 60 + 20 * 60, 'UNABLE', 'architecture', 'farah', 'Round 2 of 4 · B Shape: how should the booking portal be built? Recommended first, with a reason from this project.', 'tool: ask_questions\nround_title: B Shape\nkind: interview\nquestions:\n  - id: B1\n    header: Style\n    options:\n      - Modular monolith (recommended: team of 6, live in 4 months)\n      - Microservices\n      - Serverless functions\nbudget: 4 rounds, 15 questions'],
    ]);
    out.push(base(id, keyOf(1065), t, {
      title: 'Online exam-centre booking for learners', summary: 'Learners book their exam centre and slot online instead of calling support.',
      dept: 'support', requesterId: 'lata', channel: 'email', projects: ['lms_portal'], priority: 'normal', createdAt: c, dueAt: t + 30 * DAY,
      stepId: 'spec', stepState: 'question', stepStartedAt: c + 26 * HOUR, status: 'open', workLeft: 90, workPlanned: 140, stepCost: 120,
      touchedBy: ['lata', 'rohan', 'farah'], cost: 141, tokens: 806_000, nightMinutes: 210, messages: m,
      question: {
        fromAgentId: 'architecture',
        toRole: 'tech_lead',
        text: 'Architecture interview, round 2 of 4 · B Shape: how should the exam-centre booking portal be built?',
        options: ['Modular monolith (recommended: team of 6, live in 4 months)', 'Microservices', 'Serverless functions'],
        askedAt: c + DAY + 20 * HOUR,
      },
      artifacts: [
        art(id, 'tdrf_item', 'Request write-up', 'v1', 'requirements', 'business', c + 4 * HOUR, 'New app: 300 centres, ~50,000 bookings in exam season. Breaks the pilot fence → Needs architect.', 'Problem\n  Learners call support to book exam centres; season peaks swamp the phones.\nFence\n  New tables and a new app: the pilot fence stops it. Marked “Needs architect”.\nWho decides\n  Tech lead, with the Architecture Agent’s document (trial).'),
        art(id, 'spec', 'Architecture digest (Architecture Agent, trial)', 'v0', 'architecture', 'build', c + 26 * HOUR + 20 * MINUTE, 'Facts tagged [stated] or [inferred]; children’s data and Aadhaar flagged; 13 decisions skipped.', '## Requirements digest\n- 300 centres, ~50k bookings a season [stated]\n- Peak 2× normal in exam season [inferred]\n- Some learners are under 18 → DPDP children’s data (F2 asked) [stated]\n- Aadhaar for identity → store last 4 digits only [inferred]\n## Next\n- Round 2: B Shape · Round 3: C Data · Round 4: F DPDP\n- Then a readback; the document is written only after the tech lead confirms.'),
      ],
    }));
  }

  return out;
}
