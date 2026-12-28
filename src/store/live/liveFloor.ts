import type { SimState, Toast } from '../../domain/engine/state';
import { stepById } from '../../domain/pipeline';
import type { Persona, RequestItem } from '../../domain/types';
import type { ApiResult } from '../../integrations/api';
import * as api from '../../integrations/floorApi';
import type { Floor, FloorConnections, OneRequest } from '../../integrations/floorShapes';
import type { StoreActions } from '../useStore';
import { mergeFloor, mergeRequest } from './mergeFloor';
import { afterGate, afterPick, refused } from './toasts';

/**
 * The real floor behind the same store the demo uses: it looks at the server, and turns every action of the screens
 * into a call. What a person did shows at once from the server's own answer, never from a guess.
 */

export interface FloorState {
  status: 'loading' | 'ready' | 'failed';
  /** Why the last look failed. What was seen before stays on screen. */
  reason?: string;
  connections?: FloorConnections;
}

export interface FloorHandle {
  sim: () => SimState;
  setSim: (next: SimState) => void;
  floor: () => FloorState;
  setFloor: (f: FloorState) => void;
  me: () => Persona;
  /** Null while the super admin is free to sit in any seat. */
  seatLock: () => string | null;
  toast: (t: Toast) => void;
  /** Requests with a change on its way, so nobody sends it twice. */
  setSending: (id: string, on: boolean) => void;
  isSending: (id: string) => boolean;
}

/** On the demo floor these do nothing: there the actions of the simulation do the work. */
export interface FloorActions {
  refreshFloor: () => Promise<void>;
  /** Loads the whole case file of one request. */
  openRequest: (id: string) => Promise<void>;
  /** Somebody else sits here now: what is still on its way was for them. */
  seatChanged: () => void;
  /** Drops what the server said, before anybody looks again. */
  forgetFloor: () => void;
  pushed: (requestId: string) => void;
  takeBack: (requestId: string, stage: string, note?: string) => void;
  stopRequest: (requestId: string, reason: string) => void;
  reopenRequest: (requestId: string) => void;
}

type Overrides = Pick<StoreActions,
  | 'sendMessage' | 'pickItems' | 'decideGate' | 'answerQuestion' | 'agentBuild' | 'confirmBuild' | 'buildMyself' | 'agentTest' | 'hold' | 'resume' | 'setPipeline'
  | 'setDeptBudget' | 'setBudgetPolicy' | 'setRequestCap' | 'setOrgCap' | 'requestTopUp' | 'decideTopUp'> & FloorActions;
/** For agents the server runs; the others are designs, kept in this browser. */
interface ForAgents {
  setAgentCeiling: (agentId: string, daily: number, perJob?: number) => boolean;
  setAgentPaused: (agentId: string, paused: boolean) => boolean;
}

const good = (title: string, body?: string): Toast => ({ tone: 'good', title, ...(body ? { body } : {}) });
const info = (title: string, body?: string): Toast => ({ tone: 'info', title, ...(body ? { body } : {}) });
const newKey = (): string => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `m-${Date.now()}-${Math.random().toString(36).slice(2)}`);

const OPEN_TRIES = 4;

export function createLiveFloor(h: FloorHandle): { actions: Overrides; agents: ForAgents } {
  /** Goes up with every change and every new seat: a look that began before it would bring back the old state. */
  let epoch = 0;
  const running = new Set<string>();
  /** The super admin says which seat they sit in; everybody else has one. */
  api.setFloorSeat(() => (h.seatLock() === null ? h.me().id : null));

  const show = (floor: Floor): void => {
    floor.agents.forEach((a) => running.add(a.id));
    h.setSim(mergeFloor(h.sim(), floor, Date.now()));
    h.setFloor({ status: 'ready', connections: floor.connections });
  };
  const showOne = (one: OneRequest): void => h.setSim(mergeRequest(h.sim(), one, Date.now()));

  async function refreshFloor(): Promise<void> {
    const mine = epoch;
    const r = await api.loadFloor();
    if (mine !== epoch) return;
    if (r.ok) return show(r.data);
    const was = h.floor();
    h.setFloor({ ...was, status: was.status === 'ready' ? 'ready' : 'failed', reason: r.message });
  }

  async function openRequest(id: string): Promise<void> {
    // Something changed while it was on its way (at sign-in the seat is only just known): ask again.
    for (let go = 0; go < OPEN_TRIES; go += 1) {
      const mine = epoch;
      const r = await api.loadRequest(id);
      if (mine !== epoch) continue;
      if (r.ok) showOne(r.data);
      return;
    }
  }

  /** One change to one request. The answer is the request as it is now. */
  async function send(id: string, call: () => Promise<ApiResult<OneRequest>>, said?: Toast | ((after: RequestItem) => Toast)): Promise<void> {
    if (h.isSending(id)) return;
    h.setSending(id, true);
    epoch += 1;
    const r = await call();
    epoch += 1;
    h.setSending(id, false);
    if (r.ok) {
      showOne(r.data);
      if (said) h.toast(typeof said === 'function' ? said(r.data.request) : said);
    } else h.toast(refused(r));
    // The rest of the floor moved too: another request was split off, a budget was charged.
    await refreshFloor();
  }

  async function set(setting: api.FloorSetting, said: Toast): Promise<void> {
    epoch += 1;
    const mine = epoch;
    const r = await api.saveSetting(setting);
    if (!r.ok) return h.toast(refused(r));
    h.toast(said);
    if (mine !== epoch) return;
    show(r.data);
    // Several changes at once (eg “Pause all agents”) are saved one after the other: the last answer may miss one.
    await refreshFloor();
  }

  const find = (id: string): RequestItem | undefined => h.sim().requests.find((r) => r.id === id);
  const name = (agentId: string): string => h.sim().agents.find((a) => a.id === agentId)?.name ?? agentId;

  const actions: Overrides = {
    refreshFloor,
    openRequest,
    seatChanged: () => {
      epoch += 1;
      void refreshFloor();
    },
    forgetFloor: () => {
      epoch += 1;
      h.setSim({ ...h.sim(), requests: [], audit: [], feed: [], names: {} });
      h.setFloor({ status: 'loading' });
    },
    sendMessage: async (input) => {
      epoch += 1;
      const r = await api.raiseRequest({ text: input.text, channel: input.channel, priority: input.priority, projects: input.projects, dept: h.me().dept, key: newKey() });
      epoch += 1;
      if (!r.ok) {
        h.toast(refused(r));
        return undefined;
      }
      showOne(r.data);
      return r.data.request.id;
    },
    pickItems: (id, ids, together) => {
      const chosen = find(id)?.candidates?.filter((c) => ids.includes(c.id) && c.tag !== 'requested').length ?? 0;
      void send(id, () => api.pickNeeds(id, ids, together), (after) => afterPick(after, chosen, together));
    },
    decideGate: (id, choice, note) => {
      const r = find(id);
      // H3 is no signature: its two choices are the two ways to build.
      if (r?.stepId === 'h3') return choice === stepById('h3').options?.[1] ? actions.buildMyself(id) : actions.agentBuild(id);
      const gate = r ? stepById(r.stepId).gate : undefined;
      if (r && gate) void send(id, () => api.signGate(id, { gate, choice, note: note ?? '', since: r.stepStartedAt }), (after) => afterGate(r, after, choice));
    },
    answerQuestion: (id, text) => {
      const q = find(id)?.question;
      if (q) void send(id, () => api.answerAgent(id, text, q.askedAt), good('Answered', 'The agent carries on with your answer.'));
    },
    agentBuild: (id) => void send(id, () => api.askBuild(id), info('The Coding agent is reading the spec pack', 'It reads back what it will change. Nothing starts until you type /confirm.')),
    confirmBuild: (id) => void send(id, () => api.confirmBuild(id), good('Coding agent started', 'On the story branch only. Watch the case file.')),
    buildMyself: (id) => void send(id, () => api.buildMyself(id), good('Over to you', 'The spec pack and context.md are ready for your own AI assistant.')),
    pushed: (id) => void send(id, () => api.sayPushed(id), good('Thank you', 'It is read now, and then a colleague reviews it.')),
    agentTest: (id, scope) => void send(id, () => api.runTests(id, scope), good('Tests ran', 'Evidence is in the case file.')),
    hold: (id) => void send(id, () => api.holdRequest(id, true), info('On hold', 'Flight Control will resume it from where it stopped.')),
    resume: (id) => void send(id, () => api.holdRequest(id, false), good('Resumed')),
    setPipeline: (id, on) => void send(id, () => api.switchAgents(id, on), info(on ? 'Agents back on' : 'Agents off for this item')),
    takeBack: (id, stage, note) => void send(id, () => api.takeBack(id, stage, note ?? ''), info('Taken back', 'It waits for that decision again.')),
    stopRequest: (id, reason) => void send(id, () => api.stopRequest(id, reason), info('Stopped', 'Everybody involved can see why.')),
    reopenRequest: (id) => void send(id, () => api.reopenRequest(id), good('Open again', 'It goes on from where it was stopped.')),

    setDeptBudget: (dept, monthly) => void set({ what: 'dept_budget', dept, monthly: Math.max(0, Math.round(monthly)) }, good('Budget saved', 'Agents check it before every job.')),
    setBudgetPolicy: (dept, policy) => void set({ what: 'dept_policy', dept, policy }, good('Policy saved')),
    setRequestCap: (dept, cap) => void set({ what: 'request_cap', dept, cap: Math.max(0, Math.round(cap)) }, good('Request cap saved')),
    setOrgCap: (cap) => void set({ what: 'org_cap', monthly: Math.max(0, Math.round(cap)) }, good('Company cap saved')),
    requestTopUp: (dept, amount) => void set({ what: 'top_up', dept, amount: Math.round(amount) }, info('Top-up requested', 'Finance gets a one-tap card.')),
    decideTopUp: (dept, approve) => void set({ what: 'decide_top_up', dept, approve }, approve ? good('Top-up approved', 'Held work goes on by itself.') : info('Top-up refused', 'The department can see it.')),
  };

  return {
    actions,
    agents: {
      setAgentCeiling: (agent, daily, perJob) => {
        if (!running.has(agent)) return false;
        void set({ what: 'agent_ceiling', agent, daily: Math.max(0, Math.round(daily)), ...(perJob !== undefined ? { perJob: Math.round(perJob) } : {}) }, good('Ceiling saved'));
        return true;
      },
      setAgentPaused: (agent, paused) => {
        if (!running.has(agent)) return false;
        void set({ what: 'agent_paused', agent, paused }, paused ? { tone: 'warn', title: `${name(agent)}: paused`, body: 'Its jobs wait where they are. Nothing is lost.' } : good(`${name(agent)}: live`));
        return true;
      },
    },
  };
}
