import { displayName, PERSONAS } from '../data/people';
import { usedRatio, valueOf } from '../domain/budget';
import { checkKey, isOpen } from '../domain/engine/commandApprovals';
import { checkGate } from '../domain/engine/gates';
import type { SimState } from '../domain/engine/state';
import { primaryAgentId } from '../domain/engine/steps';
import { integrationMode } from '../domain/era';
import { stepById } from '../domain/pipeline';
import { can } from '../domain/roles';
import { DAY, isNight } from '../domain/time';
import type { Agent, CommandRequest, DeptBudget, GateId, Persona, RequestItem } from '../domain/types';

/** id → display name for people, agents, subagents and Flight Control. */
export function namesOf(sim: SimState): Record<string, string> {
  const out: Record<string, string> = { fc: 'Flight Control', people: 'People', developer: 'Developer' };
  Object.assign(out, sim.names);
  for (const p of PERSONAS) out[p.id] = p.name;
  // "Context Agent" already says it: don't make it "Context Agent agent".
  for (const a of sim.agents) out[a.id] = /agent$/i.test(a.name) ? a.name : `${a.name} agent`;
  for (const s of sim.subagents) out[s.id] = s.name;
  return out;
}

export function isOpenRequest(r: RequestItem): boolean {
  return r.status !== 'closed' && r.status !== 'not_taken';
}

export function openRequests(sim: SimState): RequestItem[] {
  return sim.requests.filter(isOpenRequest);
}

export function isNative(sim: SimState): boolean {
  return integrationMode(sim.era) === 'native';
}

/** Who or what a request is waiting for, in plain words. */
export function waitingOn(r: RequestItem, names: Record<string, string>): { who: 'agent' | 'person' | 'none'; text: string } {
  if (!isOpenRequest(r)) return { who: 'none', text: r.outcome ?? 'Closed' };
  const step = stepById(r.stepId);
  if (r.stepState === 'hold') return { who: 'person', text: r.holdReason ?? 'On hold' };
  if (r.stepState === 'question' && r.question) return { who: 'person', text: `Question for the ${r.question.toRole.replace('_', ' ')}` };
  if (r.stepState === 'readback') return { who: 'agent', text: `${names.coding ?? 'Coding agent'}: reading the spec pack` };
  if (r.awaitingConfirm) return { who: 'person', text: `/confirm from ${names[r.builderId ?? ''] ?? 'the developer'}` };
  if (step.kind === 'gate') {
    const open = step.signatures?.filter((g) => !r.approvals.some((a) => a.signatureKey === g.key)).map((g) => g.label) ?? [];
    return { who: 'person', text: `${step.gate}: ${open.join(' + ')}` };
  }
  const agentId = primaryAgentId(r);
  if (!agentId) return { who: 'person', text: `${names[r.builderId ?? ''] ?? 'Developer'} is building (Way A)` };
  return { who: 'agent', text: `${names[agentId] ?? agentId}: ${step.label.toLowerCase()}` };
}

export type InboxKind = 'gate' | 'question' | 'pick' | 'confirm' | 'command' | 'topup' | 'lesson' | 'card';

export interface InboxItem {
  id: string;
  kind: InboxKind;
  title: string;
  detail: string;
  requestId?: string;
  commandId?: string;
  gate?: GateId;
  level?: number;
  dueAt?: number;
  /** True when this person may act; false when it is shown to explain a wall. */
  canAct: boolean;
  blockedReason?: string;
  priority: number;
}

/** Everything waiting for this person, sorted the way the morning list is: due date first. */
export function inboxFor(sim: SimState, persona: Persona): InboxItem[] {
  const items: InboxItem[] = [];
  for (const r of openRequests(sim)) {
    const step = stepById(r.stepId);
    if (r.stepState === 'question' && r.question?.toRole === persona.role && (persona.role !== 'developer' || r.builderId === persona.id)) {
      items.push({ id: `q-${r.id}`, kind: 'question', title: r.question.text, detail: `${r.key} · ${r.title}`, requestId: r.id, dueAt: r.dueAt, canAct: true, priority: 3 });
    }
    if (r.awaitingConfirm && r.builderId === persona.id) {
      items.push({ id: `c-${r.id}`, kind: 'confirm', title: 'The Coding agent read back its plan. Type /confirm to start.', detail: `${r.key} · ${r.title}`, requestId: r.id, dueAt: r.dueAt, canAct: true, priority: 3 });
    }
    if (step.kind !== 'gate' || r.stepState !== 'waiting' || r.awaitingConfirm) continue;
    const check = checkGate(sim, r, persona);
    if (r.stepId === 'h0') {
      if (persona.id === r.requesterId) items.push({ id: `p-${r.id}`, kind: 'pick', title: `We found ${r.candidates?.length ?? 1} thing${(r.candidates?.length ?? 1) > 1 ? 's' : ''} in your message`, detail: `${r.key} · pick what to take up`, requestId: r.id, gate: 'H0', dueAt: r.dueAt, canAct: true, priority: 2 });
      continue;
    }
    if (check.ok || check.selfBlock) {
      items.push({
        id: `g-${r.id}`,
        kind: 'gate',
        title: `${step.gate} · ${step.label}`,
        detail: `${r.key} · ${r.title}`,
        requestId: r.id,
        gate: step.gate,
        level: step.gate === 'H6' ? 3 : undefined,
        dueAt: r.dueAt,
        canAct: check.ok,
        blockedReason: check.reason,
        priority: check.ok ? 2 : 1,
      });
    }
  }
  for (const cr of sim.commandRequests) {
    if (!isOpen(cr)) continue;
    const k = checkKey(sim, cr, persona);
    if (k.ok || k.selfBlock) {
      items.push({ id: `k-${cr.id}`, kind: 'command', title: cr.detail, detail: `L${cr.level} · asked by ${cr.askedBy}`, commandId: cr.id, requestId: cr.requestId, level: cr.level, dueAt: cr.dueBy, canAct: k.ok, blockedReason: k.reason, priority: cr.level });
    }
  }
  if (can(sim.perms, persona.role, 'budget.setDept')) {
    for (const b of sim.budgets) {
      if (b.topUp?.status === 'pending') {
        items.push({ id: `t-${b.dept}`, kind: 'topup', title: `Top-up: ₹${b.topUp.amount.toLocaleString('en-IN')} for ${b.dept}`, detail: `${Math.round(usedRatio(b) * 100)}% of the month’s AI budget used`, canAct: true, dueAt: b.topUp.at + DAY, priority: 2 });
      }
    }
  }
  if (can(sim.perms, persona.role, 'memory.lessons')) {
    for (const l of sim.lessons.filter((x) => x.status === 'proposed')) {
      items.push({ id: `l-${l.id}`, kind: 'lesson', title: `Lesson to approve: ${l.text}`, detail: `From ${l.fromKey}`, canAct: true, priority: 1 });
    }
  }
  if (can(sim.perms, persona.role, 'memory.cards')) {
    for (const c of sim.tableCards.filter((x) => x.status !== 'approved')) {
      items.push({ id: `tc-${c.table}`, kind: 'card', title: `Table card: ${c.table}`, detail: c.status === 'needs_review' ? 'Schema changed: review the card' : 'Drafted by an agent', canAct: true, priority: 1 });
    }
  }
  return items.sort((a, b) => b.priority - a.priority || (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity));
}

export function actionableCount(sim: SimState, persona: Persona): number {
  return inboxFor(sim, persona).filter((i) => i.canAct).length;
}

/** Requests an agent is working on right now. */
export function activeJobs(sim: SimState, agentId: string): RequestItem[] {
  return sim.requests.filter((r) => isOpenRequest(r) && r.stepState === 'working' && (stepById(r.stepId).agentIds ?? []).includes(agentId) && !(r.stepId === 'build' && r.buildWay === 'A'));
}

export function liveAgents(sim: SimState): Agent[] {
  return sim.agents.filter((a) => a.status !== 'planned' && a.status !== 'retired');
}

export interface Kpis {
  open: number;
  avgAgeDays: number;
  atGates: number;
  agentsWorking: number;
  questions: number;
  closedLast14: number;
  avgLeadDays: number;
  nightShare: number;
  reworkPerRequest: number;
  spentMTD: number;
  budgetMTD: number;
  valueMTD: number;
  costPerRequest: number;
  night: boolean;
}

export function kpis(sim: SimState): Kpis {
  const open = openRequests(sim);
  const now = sim.now;
  const avgAge = open.length ? open.reduce((s, r) => s + Math.max(0, now - r.createdAt), 0) / open.length / DAY : 0;
  const closed = sim.requests.filter((r) => r.status === 'closed' && r.outcome === 'Released and closed' && now - r.stepStartedAt < 14 * DAY);
  const lead = closed.length ? closed.reduce((s, r) => s + (r.stepStartedAt - r.createdAt), 0) / closed.length / DAY : 0;
  const workMinutes = sim.requests.reduce((s, r) => s + r.nightMinutes, 0);
  const total = sim.requests.reduce((s, r) => s + r.nightMinutes / 0.6, 0);
  const spent = sim.budgets.reduce((s, b) => s + b.spentMTD, 0) + sim.org.platformSpentMTD;
  const budget = sim.budgets.reduce((s, b) => s + b.monthly, 0) + sim.org.platformMonthly;
  const withCost = sim.requests.filter((r) => r.cost > 0);
  return {
    open: open.length,
    avgAgeDays: avgAge,
    atGates: open.filter((r) => stepById(r.stepId).kind === 'gate' && r.stepState === 'waiting').length,
    agentsWorking: open.filter((r) => r.stepState === 'working' && primaryAgentId(r)).length,
    questions: open.filter((r) => r.stepState === 'question').length,
    closedLast14: closed.length,
    avgLeadDays: lead,
    nightShare: total > 0 ? Math.min(0.9, workMinutes / total) : 0,
    reworkPerRequest: sim.requests.length ? sim.requests.reduce((s, r) => s + r.reworkCount, 0) / sim.requests.length : 0,
    spentMTD: spent,
    budgetMTD: budget,
    valueMTD: valueOf(closed.length),
    costPerRequest: withCost.length ? withCost.reduce((s, r) => s + r.cost, 0) / withCost.length : 0,
    night: isNight(now),
  };
}

export function budgetOf(sim: SimState, dept: DeptBudget['dept']): DeptBudget | undefined {
  return sim.budgets.find((b) => b.dept === dept);
}

export function commandOpen(sim: SimState): CommandRequest[] {
  return sim.commandRequests.filter(isOpen);
}

export function requesterName(r: RequestItem): string {
  return displayName(r.requesterId);
}
