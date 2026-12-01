import { agentMaySpend, maySpend } from '../budget';
import { hashSeed, nextRandom } from '../rng';
import { nextStepId, stepById } from '../pipeline';
import { istDayStart, istParts, isNight, isOfficeHours } from '../time';
import type { RequestItem, StepId } from '../types';
import { artifactsForStep, branchName } from './artifacts';
import { addAudit, addFeed, addMessage, findRequest, nextId, type SimState, updateRequest } from './state';

/** Display name for an actor id (agent, person or Flight Control). */
export function actorName(state: SimState, id: string, people: Record<string, string> = {}): string {
  if (id === 'fc') return 'Flight Control';
  const agent = state.agents.find((a) => a.id === id);
  if (agent) return `${agent.name} agent`;
  return people[id] ?? id;
}

function rand(state: SimState): { value: number; state: SimState } {
  const r = nextRandom(state.seed);
  return { value: r.value, state: { ...state, seed: r.seed } };
}

/** Office minutes before a colleague picks up a background gate. */
export function pickupMinutes(requestId: string, stepId: StepId): number {
  return 25 + (hashSeed(`${requestId}:${stepId}`) % 150);
}

export function primaryAgentId(r: Pick<RequestItem, 'stepId' | 'buildWay'>): string | undefined {
  const step = stepById(r.stepId);
  if (step.kind !== 'agent') return undefined;
  if (r.stepId === 'build' && r.buildWay === 'A') return undefined;
  return step.agentIds?.[0];
}

/** Enter a step: agents get a hand-off with a readback; gates open for people. */
export function enterStep(state: SimState, requestId: string, stepId: StepId): SimState {
  const step = stepById(stepId);
  const req = findRequest(state, requestId);
  if (!req) return state;
  let s = updateRequest(state, requestId, (r) => ({
    ...r,
    stepId,
    status: step.statusOnEnter,
    stepStartedAt: state.now,
    approvals: [],
    awaitingConfirm: false,
    question: undefined,
  }));

  if (step.kind === 'auto') {
    s = updateRequest(s, requestId, (r) => ({ ...r, status: 'closed', stepState: 'done', outcome: r.outcome ?? 'Released and closed' }));
    s = addMessage(s, requestId, { type: 'ACK', from: 'fc', to: req.requesterId, text: 'Closed with links to the release. The requester was told in the channel they first used. The graph added the feature to the catalogue.' });
    s = addFeed(s, 'good', `${req.key} is live and closed. ${req.title}.`, requestId, 'fc');
    return s;
  }

  if (step.kind === 'gate') {
    const pickup = pickupMinutes(requestId, stepId);
    s = updateRequest(s, requestId, (r) => ({ ...r, stepState: 'waiting', workLeft: pickup, workPlanned: pickup, stepCost: 0 }));
    const who = step.signatures?.map((g) => g.label).join(' + ') ?? 'a person';
    s = addMessage(s, requestId, { type: 'NOTE', from: 'fc', to: 'people', text: `Gate ${step.gate} is open: waiting for ${who}.`, tech: `gate: ${step.gate}\nsignatures: [${step.signatures?.map((g) => g.key).join(', ')}]` });
    return s;
  }

  // agent (or the developer, for Way A builds)
  const span = step.workMinutes ?? [10, 30];
  const costSpan = step.costRange ?? [10, 30];
  const r1 = rand(s);
  const r2 = rand(r1.state);
  s = r2.state;
  const isWayA = stepId === 'build' && req.buildWay === 'A';
  const minutes = Math.round(span[0] + r1.value * (span[1] - span[0])) * (isWayA ? 2 : 1);
  const cost = isWayA ? 0 : Math.round(costSpan[0] + r2.value * (costSpan[1] - costSpan[0]));
  s = updateRequest(s, requestId, (r) => ({ ...r, stepState: 'working', workLeft: minutes, workPlanned: minutes, stepCost: cost }));

  if (isWayA) {
    s = addMessage(s, requestId, { type: 'NOTE', from: req.builderId ?? 'developer', to: 'fc', text: 'Building it myself with my own AI assistant (Way A). The spec pack is already in the branch.' });
    return s;
  }
  const agents = (step.agentIds ?? []).filter((id) => s.agents.some((a) => a.id === id && a.status !== 'planned'));
  for (const agentId of agents) {
    s = addMessage(s, requestId, {
      type: 'HANDOFF',
      from: 'fc',
      to: agentId,
      text: `Hand-off: ${step.label.toLowerCase()} for ${req.key}. Inputs named by exact version; fence: no new tables, columns or projects.`,
      tech: `type: HANDOFF\ncase: ${req.key}\nto: ${agentId}\ntask: ${stepId}\nfence: [no_new_tables, no_new_columns, no_new_projects]`,
    });
    s = addMessage(s, requestId, {
      type: 'READBACK',
      from: agentId,
      to: 'fc',
      text: `Read back: will ${step.label.toLowerCase()}; inputs match; nothing outside the fence.`,
      tech: `type: READBACK\ncase: ${req.key}\ninputs_read: match\nwill_not_do: [anything past the fence]`,
    });
    s = addMessage(s, requestId, { type: 'CONFIRM', from: 'fc', to: agentId, text: 'Readback matches the hand-off. Go.' });
  }
  return s;
}

/** Finish the current step: outputs, acknowledgement, then the next step. */
export function finishStep(state: SimState, requestId: string): SimState {
  const req = findRequest(state, requestId);
  if (!req) return state;
  const step = stepById(req.stepId);
  let s = state;

  // Testing can find a bug: back to Build, every loop counted.
  if (req.stepId === 'test') {
    const r = rand(s);
    s = r.state;
    const chance = req.focus ? 0 : req.reworkCount === 0 ? 0.22 : 0.08;
    if (r.value < chance) {
      const bugNo = 300 + (hashSeed(req.id + req.reworkCount) % 90);
      const prefix = (req.jiraKeys[0] ?? 'BUG-0').split('-')[0];
      s = addMessage(s, requestId, { type: 'DONE', from: 'testing', to: 'fc', text: `Found a bug: ${prefix}-${bugNo} filed with steps, expected vs actual, and evidence. Back to Build on a fix/ branch.` });
      s = addFeed(s, 'warn', `${req.key}: Testing found a bug. Loop ${req.reworkCount + 1} is counted for the scorecard.`, requestId, 'testing');
      s = updateRequest(s, requestId, (x) => ({ ...x, reworkCount: x.reworkCount + 1 }));
      return enterStep(s, requestId, 'build');
    }
  }

  const step2 = step;
  const agentId = primaryAgentId(req);
  const made = artifactsForStep(req.stepId, req, s.now, (i) => `${req.id}-a${s.seq + i + 1}`);
  s = { ...s, seq: s.seq + made.length };
  s = updateRequest(s, requestId, (r) => ({
    ...r,
    artifacts: [...r.artifacts, ...made],
    status: step2.statusOnExit ?? r.status,
    branch: r.stepId === 'branch' ? branchName(r) : r.branch,
    stepState: 'done',
  }));
  if (agentId) {
    s = addMessage(s, requestId, {
      type: 'DONE',
      from: agentId,
      to: 'fc',
      text: made.length ? `Done: ${made.map((a) => a.title).join(', ')}.` : 'Done.',
      tech: `type: DONE\ncase: ${req.key}\noutputs: [${made.map((a) => `${a.kind}@${a.version}`).join(', ')}]\nevidence: attached`,
    });
    s = addMessage(s, requestId, { type: 'ACK', from: 'fc', to: agentId, text: 'Acknowledged. Status moved, next step opened.' });
    s = countNightStep(s, agentId);
    s = bumpAgentJobs(s, agentId);
  } else if (req.stepId === 'build') {
    s = addMessage(s, requestId, { type: 'DONE', from: req.builderId ?? 'developer', to: 'fc', text: 'Pushed to the story branch and opened the pull request.' });
  }
  const next = nextStepId(req.stepId);
  if (!next) return s;
  return enterStep(s, requestId, next);
}

function bumpAgentJobs(state: SimState, agentId: string): SimState {
  return { ...state, agents: state.agents.map((a) => (a.id === agentId ? { ...a, stats: { ...a.stats, jobsDone: a.stats.jobsDone + 1 } } : a)) };
}

function countNightStep(state: SimState, agentId: string): SimState {
  if (!isNight(state.now) || state.nightCounter.since === 0) return state;
  void agentId;
  return { ...state, nightCounter: { ...state.nightCounter, agentSteps: state.nightCounter.agentSteps + 1 } };
}

/** Day of month index (0-based) for the daily spend arrays. */
export function dayIndex(now: number): number {
  return istParts(now).day - 1;
}

/** Charge agent spend: request, department budget (daily series) and the agents doing the step. */
export function charge(state: SimState, requestId: string, amount: number): SimState {
  if (amount <= 0) return state;
  const req = findRequest(state, requestId);
  if (!req) return state;
  const step = stepById(req.stepId);
  const agentIds = (step.agentIds ?? []).filter((id) => state.agents.some((a) => a.id === id && a.status !== 'planned'));
  const tokens = Math.round((amount / state.org.ratePerMTokens) * 1_000_000);
  const di = dayIndex(state.now);
  const share = agentIds.length ? amount / agentIds.length : 0;
  const shareTokens = agentIds.length ? tokens / agentIds.length : 0;
  return {
    ...updateRequest(state, requestId, (r) => ({ ...r, cost: r.cost + amount, tokens: r.tokens + tokens })),
    budgets: state.budgets.map((b) => {
      if (b.dept !== req.dept) return b;
      const daily = b.daily.slice();
      while (daily.length <= di) daily.push(0);
      daily[di] = (daily[di] ?? 0) + amount;
      return { ...b, spentMTD: b.spentMTD + amount, daily };
    }),
    agents: state.agents.map((a) =>
      agentIds.includes(a.id)
        ? { ...a, stats: { ...a.stats, costToday: a.stats.costToday + share, costMonth: a.stats.costMonth + share, tokensMonth: a.stats.tokensMonth + shareTokens } }
        : a,
    ),
    nightCounter: state.nightCounter.since > 0 ? { ...state.nightCounter, cost: state.nightCounter.cost + amount } : state.nightCounter,
  };
}

/** Can the agent work on this request right now? Returns a reason when it must wait. */
export function workBlocker(state: SimState, req: RequestItem): string | null {
  if (!req.pipelineOn) return 'Agents are switched off for this item (/pipeline off).';
  const agentId = primaryAgentId(req);
  if (!agentId) return isOfficeHours(state.now) ? null : 'The developer builds in office hours.';
  const agent = state.agents.find((a) => a.id === agentId);
  if (!agent) return null;
  if (agent.status === 'paused') return `${agent.name} agent is paused.`;
  if (agent.status === 'resting') return `${agent.name} agent reached its daily ceiling and rests until midnight.`;
  const ceiling = agentMaySpend(agent.stats.costToday, agent.budget.dailyCeiling);
  if (!ceiling.allowed) return ceiling.reason ?? 'Agent ceiling reached.';
  const budget = state.budgets.find((b) => b.dept === req.dept);
  if (budget) {
    const ok = maySpend(budget, req.priority);
    if (!ok.allowed) return ok.reason ?? 'Department budget used up.';
    if (req.cost >= budget.requestCap && req.priority !== 'urgent') return `This request reached its cap of ₹${budget.requestCap}. It holds and asks the department.`;
  }
  return null;
}

/** Put a request on hold with a reason (budget, ceiling…), once. */
export function holdFor(state: SimState, requestId: string, reason: string): SimState {
  const req = findRequest(state, requestId);
  if (!req || req.stepState === 'hold') return state;
  let s = updateRequest(state, requestId, (r) => ({ ...r, stepState: 'hold', holdReason: reason }));
  s = addMessage(s, requestId, { type: 'HOLD', from: 'fc', to: 'people', text: reason });
  s = addFeed(s, 'warn', `${req.key} is waiting: ${reason}`, requestId, 'fc');
  s = addAudit(s, { actor: 'fc', actorKind: 'system', action: 'Hold', target: req.key, result: 'pending', detail: reason });
  return s;
}

export function resumeFromHold(state: SimState, requestId: string, text = 'Resumed from where it stopped.'): SimState {
  const req = findRequest(state, requestId);
  if (!req || req.stepState !== 'hold') return state;
  const step = stepById(req.stepId);
  let s = updateRequest(state, requestId, (r) => ({ ...r, stepState: step.kind === 'gate' ? 'waiting' : 'working', holdReason: undefined }));
  s = addMessage(s, requestId, { type: 'RESUME', from: 'fc', to: 'people', text });
  return s;
}

export function newRequestId(state: SimState): { id: string; state: SimState } {
  return nextId(state, 'r');
}

/** Next TDRF-style number, one above the highest in use. */
export function nextKeyNumber(state: SimState): number {
  const nums = state.requests.map((r) => Number((r.legacyKey ?? r.key).replace(/\D+/g, '')) || 0);
  return Math.max(1000, ...nums) + 1;
}

export function midnightOf(now: number): number {
  return istDayStart(now);
}
