import { describe, expect, it } from 'vitest';
import { NPC_FOR_ROLE, personaById } from '../../data/people';
import { buildScenario } from '../../data/scenario';
import { nextMorning, HOUR } from '../time';
import type { Persona } from '../types';
import { agentBuild, agentTest, answerAgentQuestion, buildMyself, captureMessage, confirmBuild, holdRequest, nudge, pickItems, resumeRequest, setPipeline } from './actions';
import { signCommand } from './commandApprovals';
import { addAgent, decideLesson, decideTopUp, setAgentStatus, setDeptBudget, setRolePermission, shareSubagent, toggleSwitch } from './config';
import { checkGate, decideGate } from './gates';
import { advanceTo, tick } from './tick';

const P = (id: string): Persona => personaById(id)!;
const req = (s: ReturnType<typeof buildScenario>, id: string) => s.requests.find((r) => r.id === id)!;

describe('scenario', () => {
  it('builds every era with consistent data', () => {
    for (const era of ['pilot', 'scale', 'company', 'unified'] as const) {
      const s = buildScenario(era);
      expect(s.requests.length).toBeGreaterThan(20);
      expect(new Set(s.requests.map((r) => r.id)).size).toBe(s.requests.length);
      expect(s.budgets).toHaveLength(6);
      const live = s.agents.filter((a) => a.status === 'live').length;
      expect(live).toBe(era === 'pilot' ? 7 : era === 'scale' ? 13 : 19);
    }
    expect(buildScenario('unified').requests[0].key.startsWith('FD-')).toBe(true);
    expect(buildScenario('unified').requests[0].legacyKey?.startsWith('TDRF-')).toBe(true);
  });

  it('has one focus request waiting at each human gate', () => {
    const s = buildScenario('pilot');
    const gates = s.requests.filter((r) => r.focus && r.stepState === 'waiting').map((r) => r.stepId).sort();
    expect(gates).toEqual(['h0', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
  });
});

describe('gates and walls', () => {
  it('H2 needs both the PO and the tech lead, then pushes to JIRA', () => {
    let s = buildScenario('pilot');
    const a = decideGate(s, 'r-1042', P('rohan'), 'Approve');
    expect(a.events[0].data?.gate).toBe('H2');
    s = a.state;
    expect(req(s, 'r-1042').stepId).toBe('h2');
    const b = decideGate(s, 'r-1042', P('farah'), 'Approve');
    s = b.state;
    const r = req(s, 'r-1042');
    expect(r.jiraKeys.length).toBe(2);
    expect(r.stepId).toBe('branch');
  });

  it('nobody approves their own code (H4)', () => {
    const s = buildScenario('pilot');
    const mine = checkGate(s, req(s, 'r-1023'), P('kabir'));
    expect(mine.ok).toBe(false);
    expect(mine.selfBlock).toBe(true);
    const tried = decideGate(s, 'r-1023', P('kabir'), 'Approve and merge');
    expect(tried.events[0].type).toBe('gate.blocked.self');
    expect(req(tried.state, 'r-1023').stepId).toBe('h4');
    const ok = decideGate(s, 'r-1023', P('farah'), 'Approve and merge');
    expect(req(ok.state, 'r-1023').stepId).toBe('test');
  });

  it('roles that don’t hold a gate get a plain reason', () => {
    const s = buildScenario('pilot');
    const r = decideGate(s, 'r-1051', P('kabir'), 'Open it');
    expect(r.toast?.body).toMatch(/H1/);
    expect(req(r.state, 'r-1051').stepId).toBe('h1');
  });

  it('H1 can merge or close; H6 needs the manager after the developer', () => {
    const s = buildScenario('pilot');
    const merged = decideGate(s, 'r-1051', P('rohan'), 'Merge with existing');
    expect(req(merged.state, 'r-1051').status).toBe('closed');
    const released = decideGate(s, 'r-1017', P('vikram'), 'Release');
    expect(req(released.state, 'r-1017').stepId).toBe('release');
  });

  it('H5 needs QA and the requester themselves', () => {
    let s = buildScenario('pilot');
    s = decideGate(s, 'r-1029', P('ishita'), 'Accept').state;
    expect(req(s, 'r-1029').stepId).toBe('h5');
    s = decideGate(s, 'r-1029', P('asha'), 'Accept').state;
    expect(req(s, 'r-1029').stepId).toBe('h6');
    const back = decideGate(buildScenario('pilot'), 'r-1029', P('ishita'), 'Found a problem');
    expect(req(back.state, 'r-1029').stepId).toBe('build');
    expect(req(back.state, 'r-1029').reworkCount).toBe(1);
  });
});

describe('requests and commands', () => {
  it('capture → PII removed → candidates → pick → research', () => {
    const s = buildScenario('pilot');
    const cap = captureMessage(s, P('asha'), { text: '1) holiday calendar in the LMS for 9876543210 2) receipt download again', channel: 'gchat', priority: 'normal', projects: ['lms_portal'] });
    expect(cap.events.map((e) => e.type)).toEqual(expect.arrayContaining(['capture.redacted', 'capture.submitted']));
    const created = cap.state.requests[0];
    expect(created.piiRedacted).toBe(1);
    expect(created.summary).not.toContain('9876543210');
    expect(created.stepId).toBe('h0');
    expect(cap.state.audit.some((a) => a.control === 'E1')).toBe(true);
    const picked = pickItems(cap.state, created.id, P('asha'), created.candidates!.filter((c) => c.picked).map((c) => c.id));
    expect(req(picked.state, created.id).stepId).toBe('research');
    expect(picked.events[0].type).toBe('h0.picked');
  });

  it('something that exists but is not enough can be taken up, and nothing ticked closes it', () => {
    const s = buildScenario('pilot');
    const cap = captureMessage(s, P('asha'), { text: 'Learners want to download the receipt again', channel: 'gchat', priority: 'normal', projects: ['fees_api'] });
    const r = cap.state.requests[0];
    expect(r.candidates?.map((c) => [c.tag, c.picked])).toEqual([['exists', false]]);
    expect(req(pickItems(cap.state, r.id, P('asha'), [r.candidates![0].id]).state, r.id).stepId).toBe('research');
    const closed = req(pickItems(cap.state, r.id, P('asha'), []).state, r.id);
    expect([closed.status, closed.outcome]).toEqual(['closed', 'Nothing new to file']);
  });

  it('bugs go straight to JIRA and questions are answered', () => {
    const s = buildScenario('pilot');
    const bug = captureMessage(s, P('asha'), { text: 'The refund page is broken on mobile', channel: 'email', priority: 'high', projects: ['lms_portal'] });
    expect(bug.state.requests[0].kind).toBe('bug');
    expect(bug.state.requests[0].stepId).toBe('h3');
    const q = captureMessage(s, P('asha'), { text: 'Where can learners download the receipt?', channel: 'gchat', priority: 'normal', projects: [] });
    expect(q.state.requests[0].status).toBe('closed');
  });

  it('/agent build reads back and waits for /confirm from the same person', () => {
    let s = buildScenario('pilot');
    s = agentBuild(s, 'r-1036', P('kabir')).state;
    expect(req(s, 'r-1036').awaitingConfirm).toBe(true);
    expect(confirmBuild(s, 'r-1036', P('farah')).toast?.title).toMatch(/Only the person/);
    const c = confirmBuild(s, 'r-1036', P('kabir'));
    expect(c.events[0].type).toBe('cmd.confirm');
    expect(req(c.state, 'r-1036').stepId).toBe('build');
    expect(req(c.state, 'r-1036').buildWay).toBe('B');
    const wayA = buildMyself(buildScenario('pilot'), 'r-1036', P('kabir'));
    expect(req(wayA.state, 'r-1036').buildWay).toBe('A');
  });

  it('answers an agent question; tests on demand; hold, resume and the item switch', () => {
    let s = buildScenario('pilot');
    expect(answerAgentQuestion(s, 'r-1047', P('rohan'), 'x').toast?.title).toMatch(/someone else/);
    s = answerAgentQuestion(s, 'r-1047', P('kabir'), 'Active leads only').state;
    expect(req(s, 'r-1047').stepState).toBe('working');
    const t = agentTest(s, 'r-1033', P('ishita'), 'all');
    expect(t.events[0].type).toBe('cmd.test');
    s = holdRequest(s, 'r-1042', P('rohan')).state;
    expect(req(s, 'r-1042').stepState).toBe('hold');
    s = resumeRequest(s, 'r-1042', P('rohan')).state;
    expect(req(s, 'r-1042').stepState).toBe('waiting');
    s = setPipeline(s, 'r-1042', P('rohan'), false).state;
    expect(req(s, 'r-1042').pipelineOn).toBe(false);
  });

  it('L2 promote: not the author; approval moves the request to UAT', () => {
    const s = buildScenario('pilot');
    const author = signCommand(s, 'cr-l2', P('kabir'), true, 'x');
    expect(author.state.commandRequests.find((c) => c.id === 'cr-l2')!.status).toBe('approved');
    expect(req(author.state, 'r-1033').stepId).toBe('h5');
  });

  it('L4 needs two keys', () => {
    let s = buildScenario('pilot');
    const first = signCommand(s, 'cr-l4', P('rajiv'), true, 'IAM');
    expect(first.events[0].data?.level).toBe(4);
    s = first.state;
    expect(s.commandRequests.find((c) => c.id === 'cr-l4')!.status).toBe('pending');
    expect(signCommand(s, 'cr-l4', P('kabir'), true, 'IAM').toast?.title).toMatch(/Not your key/);
    s = signCommand(s, 'cr-l4', P('meera'), true, 'IAM').state;
    expect(s.commandRequests.find((c) => c.id === 'cr-l4')!.status).toBe('approved');
  });
});

describe('configuration', () => {
  it('budgets, top-ups and permissions by role', () => {
    let s = buildScenario('pilot');
    expect(setDeptBudget(s, P('kabir'), 'ops', 9000).state.budgets.find((b) => b.dept === 'ops')!.monthly).toBe(3500);
    s = setDeptBudget(s, P('neha'), 'ops', 9000).state;
    expect(s.budgets.find((b) => b.dept === 'ops')!.monthly).toBe(9000);
    const before = s.budgets.find((b) => b.dept === 'admissions')!.monthly;
    s = decideTopUp(s, P('neha'), 'admissions', true).state;
    expect(s.budgets.find((b) => b.dept === 'admissions')!.monthly).toBeGreaterThan(before);
  });

  it('subagent walls, roles walls, switches, lessons, agents', () => {
    const s = buildScenario('pilot');
    const wall = shareSubagent(s, P('sam'), 'hidden-test-writer', 'coding');
    expect(wall.toast?.tone).toBe('bad');
    expect(shareSubagent(s, P('sam'), 'test-runner', 'coding').events[0].type).toBe('subagent.wall');
    expect(setRolePermission(s, P('sam'), 'developer', 'see.hiddenTests', true).events[0].type).toBe('role.wall');
    expect(toggleSwitch(s, P('farah'), 'fees_api', 'rollback_smoke', 'master', true).toast?.title).toMatch(/Not allowed/);
    const sw = toggleSwitch(s, P('vikram'), 'fees_api', 'rollback_smoke', 'master', true);
    expect(sw.state.switches.fees_api.rollback_smoke.master).toBe(true);
    expect(decideLesson(s, P('farah'), 'les-1', true).events[0].type).toBe('lesson.approved');
    const paused = setAgentStatus(s, P('sam'), 'coding', 'paused');
    expect(paused.state.agents.find((a) => a.id === 'coding')!.status).toBe('paused');
    const intake = s.agents[0];
    expect(addAgent(s, P('sam'), intake, []).toast?.title).toMatch(/taken/);
    const fresh = addAgent(s, P('sam'), { ...intake, id: 'new-one', name: 'New one', source: 'built', status: 'draft' }, []);
    expect(fresh.events[0].type).toBe('agent.created');
  });
});

describe('time moves', () => {
  it('agents keep working overnight and the morning report appears', () => {
    const s0 = buildScenario('pilot');
    const s1 = advanceTo(s0, nextMorning(s0.now + 12 * HOUR), NPC_FOR_ROLE);
    expect(s1.now).toBeGreaterThan(s0.now);
    expect(s1.nightReport).toBeDefined();
    const doneBefore = s0.agents.reduce((n, a) => n + a.stats.jobsDone, 0);
    const doneAfter = s1.agents.reduce((n, a) => n + a.stats.jobsDone, 0);
    expect(doneAfter).toBeGreaterThan(doneBefore);
    // focus gates never auto-approve
    expect(req(s1, 'r-1042').stepId).toBe('h2');
    const spent = s1.budgets.reduce((n, b) => n + b.spentMTD, 0) - s0.budgets.reduce((n, b) => n + b.spentMTD, 0);
    expect(spent).toBeGreaterThan(0);
  });

  it('tick is deterministic and nudge finishes an agent step', () => {
    const a = tick(buildScenario('pilot'), 120, NPC_FOR_ROLE);
    const b = tick(buildScenario('pilot'), 120, NPC_FOR_ROLE);
    expect(a.requests.map((r) => r.stepId)).toEqual(b.requests.map((r) => r.stepId));
    const s = buildScenario('pilot');
    const working = s.requests.find((r) => r.stepState === 'working' && r.stepId === 'spec')!;
    const n = nudge(s, working.id);
    expect(req(n.state, working.id).stepId).toBe('h2');
  });
});
