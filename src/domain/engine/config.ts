import { attachSubagent, detachSubagent } from '../crew';
import { approversFor, LEVEL_SLA_WORKING_HOURS, scoreCommand } from '../levels';
import { EV } from '../missions';
import { can, setPermission } from '../roles';
import { addWorkingHours } from '../time';
import type { Agent, AgentStatus, BudgetPolicy, DeptId, DomainEvent, Env, Factors, Permission, Persona, Role, Subagent } from '../types';
import { addAudit, addFeed, nextId, result, type ActionResult, type SimState } from './state';

function deny(state: SimState, persona: Persona, action: string, why: string): ActionResult {
  const s = addAudit(state, { actor: persona.id, actorKind: 'person', role: persona.role, action, result: 'blocked', detail: why });
  return result(s, [], { tone: 'warn', title: 'Not allowed for your role', body: why });
}

// ---------------------------------------------------------------- money

export function setDeptBudget(state: SimState, persona: Persona, dept: DeptId, monthly: number): ActionResult {
  if (!can(state.perms, persona.role, 'budget.setDept')) return deny(state, persona, `Set ${dept} budget`, 'Finance or the Head of Technology sets department budgets.');
  const value = Math.max(0, Math.round(monthly));
  const before = state.budgets.find((b) => b.dept === dept)?.monthly ?? 0;
  let s: SimState = { ...state, budgets: state.budgets.map((b) => (b.dept === dept ? { ...b, monthly: value } : b)) };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `Set ${dept} AI budget ₹${before.toLocaleString('en-IN')} → ₹${value.toLocaleString('en-IN')} a month`, result: 'ok' });
  s = addFeed(s, 'person', `${persona.name} set the ${dept} AI budget to ₹${value.toLocaleString('en-IN')} a month.`, undefined, persona.id);
  return result(s, [{ type: EV.budgetSet, personaId: persona.id, role: persona.role, data: { dept, monthly: value } }], { tone: 'good', title: 'Budget saved', body: 'Agents check it before every job.' });
}

export function setBudgetPolicy(state: SimState, persona: Persona, dept: DeptId, policy: BudgetPolicy): ActionResult {
  if (!can(state.perms, persona.role, 'budget.setDept')) return deny(state, persona, `Set ${dept} policy`, 'Finance or the Head of Technology sets what happens at 100%.');
  let s: SimState = { ...state, budgets: state.budgets.map((b) => (b.dept === dept ? { ...b, policy } : b)) };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `Set ${dept} policy at 100%: ${policy}`, result: 'ok' });
  return result(s, [{ type: EV.budgetSet, personaId: persona.id, role: persona.role, data: { dept, policy } }], { tone: 'good', title: 'Policy saved' });
}

export function setRequestCap(state: SimState, persona: Persona, dept: DeptId, cap: number): ActionResult {
  if (!can(state.perms, persona.role, 'budget.setDept')) return deny(state, persona, `Set ${dept} request cap`, 'Finance or the Head of Technology sets request caps.');
  let s: SimState = { ...state, budgets: state.budgets.map((b) => (b.dept === dept ? { ...b, requestCap: Math.max(50, Math.round(cap)) } : b)) };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `Set ${dept} per-request cap to ₹${Math.round(cap)}`, result: 'ok' });
  return result(s, [{ type: EV.budgetSet, personaId: persona.id, role: persona.role, data: { dept, cap } }], { tone: 'good', title: 'Request cap saved' });
}

export function setOrgCap(state: SimState, persona: Persona, monthlyCap: number): ActionResult {
  if (!can(state.perms, persona.role, 'budget.setOrg')) return deny(state, persona, 'Set company cap', 'Only Finance or the Head of Technology sets the company cap.');
  let s: SimState = { ...state, org: { ...state.org, monthlyCap: Math.max(0, Math.round(monthlyCap)) } };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `Set company AI cap to ₹${Math.round(monthlyCap).toLocaleString('en-IN')}`, result: 'ok' });
  return result(s, [{ type: EV.budgetSet, personaId: persona.id, role: persona.role, data: { dept: 'org' } }], { tone: 'good', title: 'Company cap saved' });
}

export function requestTopUp(state: SimState, persona: Persona, dept: DeptId, amount: number): ActionResult {
  let s: SimState = { ...state, budgets: state.budgets.map((b) => (b.dept === dept ? { ...b, topUp: { amount: Math.round(amount), by: persona.id, at: state.now, status: 'pending' } } : b)) };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `Asked for a ₹${Math.round(amount).toLocaleString('en-IN')} top-up for ${dept}`, result: 'pending' });
  s = addFeed(s, 'warn', `${persona.name} asked Finance for a ₹${Math.round(amount).toLocaleString('en-IN')} top-up for ${dept}.`, undefined, persona.id);
  return result(s, [{ type: EV.topUpRequested, personaId: persona.id, role: persona.role, data: { dept } }], { tone: 'info', title: 'Top-up requested', body: 'Finance gets a one-tap card.' });
}

export function decideTopUp(state: SimState, persona: Persona, dept: DeptId, approve: boolean): ActionResult {
  if (!can(state.perms, persona.role, 'budget.setDept')) return deny(state, persona, `Decide ${dept} top-up`, 'Finance or the Head of Technology answers top-ups.');
  const b = state.budgets.find((x) => x.dept === dept);
  if (!b?.topUp || b.topUp.status !== 'pending') return result(state);
  const amount = b.topUp.amount;
  let s: SimState = {
    ...state,
    budgets: state.budgets.map((x) =>
      x.dept === dept ? { ...x, monthly: approve ? x.monthly + amount : x.monthly, topUp: { ...b.topUp!, status: approve ? 'approved' : 'rejected' } } : x,
    ),
  };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `${approve ? 'Approved' : 'Refused'} ₹${amount.toLocaleString('en-IN')} top-up for ${dept}`, result: 'ok' });
  s = addFeed(s, approve ? 'good' : 'person', `${persona.name} ${approve ? 'approved' : 'refused'} the ${dept} top-up of ₹${amount.toLocaleString('en-IN')}.`, undefined, persona.id);
  return result(s, [{ type: EV.topUpDecided, personaId: persona.id, role: persona.role, data: { dept, approve } }], { tone: approve ? 'good' : 'info', title: approve ? 'Top-up approved' : 'Top-up refused', body: approve ? 'Held work resumes on the next tick.' : 'The department head was told why.' });
}

export function setAgentCeiling(state: SimState, persona: Persona, agentId: string, dailyCeiling: number, perJobCap?: number): ActionResult {
  if (!can(state.perms, persona.role, 'budget.setAgent')) return deny(state, persona, `Set ${agentId} ceiling`, 'The pipeline owner sets agent ceilings.');
  let s: SimState = {
    ...state,
    agents: state.agents.map((a) => (a.id === agentId ? { ...a, budget: { dailyCeiling: Math.max(0, Math.round(dailyCeiling)), perJobCap: perJobCap ?? a.budget.perJobCap } } : a)),
  };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `Set ${agentId} daily ceiling to ₹${Math.round(dailyCeiling)}`, result: 'ok' });
  return result(s, [{ type: EV.budgetSet, personaId: persona.id, role: persona.role, data: { agent: agentId } }], { tone: 'good', title: 'Ceiling saved' });
}

// ---------------------------------------------------------------- agents and subagents

export function setAgentStatus(state: SimState, persona: Persona, agentId: string, status: AgentStatus): ActionResult {
  const pausing = status === 'paused' || status === 'live';
  const perm: Permission = pausing ? 'agents.pause' : 'agents.manage';
  if (!can(state.perms, persona.role, perm) && !can(state.perms, persona.role, 'agents.manage')) {
    return deny(state, persona, `Set ${agentId} to ${status}`, 'The pipeline owner, Head of Tech or Security can pause agents.');
  }
  const agent = state.agents.find((a) => a.id === agentId);
  if (!agent) return result(state);
  let s: SimState = { ...state, agents: state.agents.map((a) => (a.id === agentId ? { ...a, status } : a)) };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `${agent.name} agent → ${status}`, result: 'ok' });
  s = addFeed(s, status === 'paused' ? 'warn' : 'person', `${persona.name} set the ${agent.name} agent to ${status}.`, undefined, persona.id);
  const events: DomainEvent[] = status === 'paused' ? [{ type: EV.agentPaused, personaId: persona.id, role: persona.role, data: { agent: agentId } }] : [];
  return result(s, events, { tone: status === 'paused' ? 'warn' : 'good', title: `${agent.name}: ${status}`, body: status === 'paused' ? 'Its jobs wait where they are. Nothing is lost.' : undefined });
}

export function addAgent(state: SimState, persona: Persona, agent: Agent, newSubs: Subagent[]): ActionResult {
  if (!can(state.perms, persona.role, 'agents.manage')) return deny(state, persona, `Add agent ${agent.name}`, 'Only the pipeline owner adds agents.');
  if (state.agents.some((a) => a.id === agent.id)) {
    return result(state, [], { tone: 'warn', title: 'That id is taken', body: `An agent called “${agent.id}” is already on the floor.` });
  }
  const subs = [...state.subagents.filter((s0) => !newSubs.some((n) => n.id === s0.id)), ...newSubs];
  const usedSubs = subs.map((s0) => (agent.subagentIds.includes(s0.id) && !s0.usedBy.includes(agent.id) ? { ...s0, usedBy: [...s0.usedBy, agent.id] } : s0));
  let s: SimState = { ...state, agents: [...state.agents, { ...agent, createdAt: state.now }], subagents: usedSubs };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `${agent.source === 'imported' ? 'Imported' : 'Built'} agent ${agent.name} (${agent.status})`, result: 'ok', detail: `lane ${agent.lane}, ${agent.subagentIds.length} subagents, ceiling ₹${agent.budget.dailyCeiling}/day` });
  s = addFeed(s, 'agent', `New crew member: the ${agent.name} agent joined as ${agent.status}.`, undefined, persona.id);
  const type = agent.source === 'imported' ? EV.agentImported : EV.agentCreated;
  return result(s, [{ type, personaId: persona.id, role: persona.role, data: { agent: agent.id } }], { tone: 'good', title: `${agent.name} joined the crew`, body: `Status: ${agent.status}. It goes live only after a trial on past requests and a shadow run.` });
}

export function updateAgent(state: SimState, persona: Persona, agentId: string, patch: Partial<Agent>): ActionResult {
  if (!can(state.perms, persona.role, 'agents.manage')) return deny(state, persona, `Change agent ${agentId}`, 'Only the pipeline owner changes agents.');
  const agent = state.agents.find((a) => a.id === agentId);
  if (!agent) return result(state);
  const bump = bumpVersion(agent.version);
  let s: SimState = { ...state, agents: state.agents.map((a) => (a.id === agentId ? { ...a, ...patch, version: bump } : a)) };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `Changed ${agent.name} agent → ${bump}`, result: 'ok', detail: Object.keys(patch).join(', ') });
  return result(s, [], { tone: 'good', title: `${agent.name} saved as ${bump}`, body: 'The previous version is kept; you can roll the agent back.' });
}

function bumpVersion(v: string): string {
  const m = /^v(\d+)\.(\d+)$/.exec(v);
  if (!m) return 'v1.1';
  return `v${m[1]}.${Number(m[2]) + 1}`;
}

export function shareSubagent(state: SimState, persona: Persona, subId: string, agentId: string): ActionResult {
  if (!can(state.perms, persona.role, 'subagents.manage')) return deny(state, persona, `Share ${subId}`, 'Only the pipeline owner shares subagents.');
  const r = attachSubagent(state.agents, state.subagents, subId, agentId);
  const sub = state.subagents.find((x) => x.id === subId);
  const agent = state.agents.find((x) => x.id === agentId);
  if (!r.check.ok) {
    let s = addAudit(state, { actor: persona.id, actorKind: 'person', role: persona.role, action: `Tried to give ${sub?.name ?? subId} to ${agent?.name ?? agentId}`, result: 'blocked', detail: r.check.reason });
    const events: DomainEvent[] = r.check.wall ? [{ type: EV.subagentWall, personaId: persona.id, role: persona.role, data: { sub: subId, agent: agentId } }] : [];
    if (r.check.wall) s = addFeed(s, 'warn', `Wall held: ${sub?.name} can’t serve the ${agent?.name} agent.`, undefined, persona.id);
    return result(s, events, { tone: 'bad', title: r.check.wall ? 'Blocked by a wall' : 'Can’t share that', body: r.check.reason });
  }
  let s: SimState = { ...state, agents: r.agents, subagents: r.subs };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `Gave ${sub?.name} to the ${agent?.name} agent`, result: 'ok', detail: r.check.reason });
  return result(s, [{ type: EV.subagentShared, personaId: persona.id, role: persona.role, data: { sub: subId, agent: agentId } }], { tone: 'good', title: 'Shared', body: r.check.reason });
}

export function unshareSubagent(state: SimState, persona: Persona, subId: string, agentId: string): ActionResult {
  if (!can(state.perms, persona.role, 'subagents.manage')) return deny(state, persona, `Unshare ${subId}`, 'Only the pipeline owner changes subagents.');
  const r = detachSubagent(state.agents, state.subagents, subId, agentId);
  const s = addAudit({ ...state, agents: r.agents, subagents: r.subs }, { actor: persona.id, actorKind: 'person', role: persona.role, action: `Took ${subId} away from ${agentId}`, result: 'ok' });
  return result(s, [], { tone: 'info', title: 'Removed' });
}

export function addSubagent(state: SimState, persona: Persona, sub: Subagent): ActionResult {
  if (!can(state.perms, persona.role, 'subagents.manage')) return deny(state, persona, `Add subagent ${sub.name}`, 'Only the pipeline owner adds subagents.');
  if (state.subagents.some((x) => x.id === sub.id)) return result(state, [], { tone: 'warn', title: 'That id is taken' });
  let s: SimState = { ...state, subagents: [...state.subagents, sub] };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `Built subagent ${sub.name} (${sub.scope})`, result: 'ok' });
  return result(s, [{ type: EV.subagentShared, personaId: persona.id, role: persona.role, data: { sub: sub.id } }], { tone: 'good', title: `${sub.name} is ready`, body: 'Give it to an agent from the subagent list.' });
}

// ---------------------------------------------------------------- controls

export function toggleSwitch(state: SimState, persona: Persona, project: string, fixId: string, env: Env, on: boolean): ActionResult {
  const perm: Permission = env === 'master' ? 'switches.prod' : 'switches.nonProd';
  if (!can(state.perms, persona.role, perm)) {
    return deny(state, persona, `Switch ${fixId} on ${project}/${env}`, env === 'master' ? 'Production switches need the manager (they turn an L3 action into L1).' : 'Tech leads, managers and the pipeline owner set dev and UAT switches.');
  }
  const board = state.switches[project] ?? {};
  const row = board[fixId] ?? { dev: false, uat: false, master: false };
  let s: SimState = { ...state, switches: { ...state.switches, [project]: { ...board, [fixId]: { ...row, [env]: on } } } };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `${on ? 'Switched on' : 'Switched off'} “${fixId}” for ${project} · ${env}`, result: 'ok', level: env === 'master' ? 3 : 2 });
  s = addFeed(s, 'person', `${persona.name} switched ${on ? 'on' : 'off'} an auto-fix for ${project} (${env}). Developer and QA were told.`, undefined, persona.id);
  return result(s, [{ type: EV.switchToggled, personaId: persona.id, role: persona.role, data: { env, on } }], { tone: 'good', title: on ? 'Switched on' : 'Switched off', body: on ? 'When it fires, the developer and QA hear at once, with an Undo.' : 'The agent will gather evidence and ask instead.' });
}

export function setRolePermission(state: SimState, persona: Persona, role: Role, permission: Permission, on: boolean): ActionResult {
  if (!can(state.perms, persona.role, 'roles.manage')) return deny(state, persona, `Change ${role}/${permission}`, 'Only the pipeline owner changes who can do what.');
  const r = setPermission(state.perms, role, permission, on);
  if (r.blocked) {
    const action = on ? `Tried to give ${role} “${permission}”` : `Tried to take “${permission}” from ${role}`;
    const s = addAudit(state, { actor: persona.id, actorKind: 'person', role: persona.role, action, result: 'blocked', detail: r.blocked.reason });
    if (!on) return result(s, [], { tone: 'bad', title: 'Always on', body: r.blocked.reason });
    return result(s, [{ type: EV.roleWall, personaId: persona.id, role: persona.role, data: { permission } }], { tone: 'bad', title: 'Locked by a wall', body: r.blocked.reason });
  }
  let s: SimState = { ...state, perms: r.perms };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `${on ? 'Gave' : 'Took'} “${permission}” ${on ? 'to' : 'from'} ${role}`, result: 'ok' });
  return result(s, [{ type: EV.roleChanged, personaId: persona.id, role: persona.role, data: { permission, on } }], { tone: 'good', title: 'Saved' });
}

// ---------------------------------------------------------------- memory

export function decideLesson(state: SimState, persona: Persona, lessonId: string, approve: boolean): ActionResult {
  if (!can(state.perms, persona.role, 'memory.lessons')) return deny(state, persona, 'Decide a lesson', 'A lesson becomes a rule only after a tech lead approves it.');
  const lesson = state.lessons.find((l) => l.id === lessonId);
  if (!lesson) return result(state);
  let s: SimState = { ...state, lessons: state.lessons.map((l) => (l.id === lessonId ? { ...l, status: approve ? 'approved' : 'rejected', decidedBy: persona.id } : l)) };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `${approve ? 'Approved' : 'Rejected'} lesson: ${lesson.text}`, result: 'ok' });
  if (approve) s = addFeed(s, 'good', `New rule for every agent: “${lesson.text}”`, undefined, persona.id);
  const events: DomainEvent[] = approve ? [{ type: EV.lessonApproved, personaId: persona.id, role: persona.role }] : [];
  return result(s, events, { tone: approve ? 'good' : 'info', title: approve ? 'Every agent learned it' : 'Lesson rejected' });
}

export function decideTableCard(state: SimState, persona: Persona, table: string, approve: boolean): ActionResult {
  if (!can(state.perms, persona.role, 'memory.cards')) return deny(state, persona, 'Approve a table card', 'A tech lead approves table cards.');
  let s: SimState = { ...state, tableCards: state.tableCards.map((c) => (c.table === table ? { ...c, status: approve ? 'approved' : 'draft', approvedBy: approve ? persona.id : undefined } : c)) };
  s = addAudit(s, { actor: persona.id, actorKind: 'person', role: persona.role, action: `${approve ? 'Approved' : 'Sent back'} table card ${table}`, result: 'ok' });
  return result(s, approve ? [{ type: EV.cardApproved, personaId: persona.id, role: persona.role }] : [], { tone: 'good', title: approve ? 'Card approved' : 'Card sent back' });
}

// ---------------------------------------------------------------- ask for a command (agents)

export function askCommand(
  state: SimState,
  commandId: string,
  detail: string,
  askedBy: string,
  factors: Factors,
  opts: { requestId?: string; authorId?: string; cost?: number; floor?: 0 | 1 | 2 | 3 | 4; ownerList?: boolean } = {},
): SimState {
  const scored = scoreCommand(factors, { floor: opts.floor, ownerList: opts.ownerList });
  const { id, state: s0 } = nextId(state, 'cr');
  const due = addWorkingHours(state.now, LEVEL_SLA_WORKING_HOURS[scored.level] || 18);
  return {
    ...s0,
    commandRequests: [
      {
        id,
        commandId,
        requestId: opts.requestId,
        detail,
        askedBy,
        askedAt: state.now,
        factors,
        level: scored.level,
        needs: approversFor(scored.level, factors),
        approvals: [],
        status: 'pending',
        dueBy: due,
        authorId: opts.authorId,
        cost: opts.cost,
      },
      ...s0.commandRequests,
    ],
  };
}
