import type { KgGraph, RepoSync } from '../graph/types';
import type {
  Agent,
  AuditEntry,
  Automation,
  CaseMessage,
  CommandRequest,
  DeptBudget,
  DomainEvent,
  Era,
  FeedItem,
  FeedTone,
  Lesson,
  OrgBudget,
  Permission,
  RequestItem,
  Role,
  Subagent,
  SwitchBoard,
  TableCard,
} from '../types';

export const STATE_VERSION = 4;

export interface NightReport {
  from: number;
  to: number;
  agentSteps: number;
  messages: number;
  cost: number;
  questions: number;
  gatesWaiting: number;
  highlights: string[];
}

export interface SimState {
  version: number;
  era: Era;
  now: number;
  /** Seeded random state. */
  seed: number;
  /** Id counter. */
  seq: number;
  requests: RequestItem[];
  agents: Agent[];
  subagents: Subagent[];
  commandRequests: CommandRequest[];
  budgets: DeptBudget[];
  org: OrgBudget;
  switches: SwitchBoard;
  /** "When this happens, do that" rules written by people (Automations screen). */
  automations: Automation[];
  perms: Record<Role, Permission[]>;
  lessons: Lesson[];
  tableCards: TableCard[];
  repos: RepoSync[];
  graph: KgGraph;
  audit: AuditEntry[];
  /** Real floor: the counters of the whole black box, which every seat may see. */
  auditCounts?: { total: number; blocked: number; safeguards: number; decisions: number; byControl: { control: string; count: number }[] };
  feed: FeedItem[];
  nightReport?: NightReport;
  /** Agent steps finished since 6 PM (reset each evening). */
  nightCounter: { since: number; agentSteps: number; messages: number; cost: number };
  /** Names of people on the real floor who have no seat of their own (eg somebody in JIRA), by their id. */
  names?: Record<string, string>;
}

export interface Toast {
  tone: 'good' | 'info' | 'warn' | 'bad';
  title: string;
  body?: string;
}

export interface ActionResult {
  state: SimState;
  events: DomainEvent[];
  toast?: Toast;
}

export const MAX_AUDIT = 400;
export const MAX_FEED = 60;

export function nextId(state: SimState, prefix: string): { id: string; state: SimState } {
  const seq = state.seq + 1;
  return { id: `${prefix}-${seq.toString(36)}`, state: { ...state, seq } };
}

export function addAudit(state: SimState, entry: Omit<AuditEntry, 'id' | 'at'> & { at?: number }): SimState {
  const { id, state: s } = nextId(state, 'au');
  const full: AuditEntry = { id, at: entry.at ?? s.now, ...entry };
  return { ...s, audit: [full, ...s.audit].slice(0, MAX_AUDIT) };
}

export function addFeed(state: SimState, tone: FeedTone, text: string, requestId?: string, actor?: string): SimState {
  const { id, state: s } = nextId(state, 'fd');
  const item: FeedItem = { id, at: s.now, tone, text, requestId, actor };
  return { ...s, feed: [item, ...s.feed].slice(0, MAX_FEED) };
}

export function updateRequest(state: SimState, id: string, fn: (r: RequestItem) => RequestItem): SimState {
  return { ...state, requests: state.requests.map((r) => (r.id === id ? fn(r) : r)) };
}

export function findRequest(state: SimState, id: string): RequestItem | undefined {
  return state.requests.find((r) => r.id === id);
}

export function addMessage(
  state: SimState,
  requestId: string,
  msg: Omit<CaseMessage, 'id' | 'at'> & { at?: number },
): SimState {
  const { id, state: s } = nextId(state, 'msg');
  const full: CaseMessage = { id, at: msg.at ?? s.now, ...msg };
  const counted = s.now >= s.nightCounter.since && isNightCount(s) ? { ...s.nightCounter, messages: s.nightCounter.messages + 1 } : s.nightCounter;
  return { ...updateRequest(s, requestId, (r) => ({ ...r, messages: [...r.messages, full] })), nightCounter: counted };
}

function isNightCount(s: SimState): boolean {
  return s.nightCounter.since > 0;
}

export function result(state: SimState, events: DomainEvent[] = [], toast?: Toast): ActionResult {
  return { state, events, toast };
}
