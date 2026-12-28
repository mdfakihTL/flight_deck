import type { BudgetPolicy, Channel, DeptId, GateId, Priority } from '../domain/types';
import { apiCall, apiFile, type ApiResult } from './api';
import { checked } from './checked';
import { DocBodyShape, FloorShape, OneRequestShape, type DocBody, type Floor, type OneRequest } from './floorShapes';

/**
 * The real floor on FlightDeck's server: every request, agent and budget, and everything a person can do to them. The
 * server decides who may do what; this only asks. The super admin says in which seat they sit, everybody else has one.
 */

const BASE = '/api/floor';
const requestUrl = (id: string): string => `${BASE}/requests/${encodeURIComponent(id)}`;

/** The seat the super admin sits in; null for everybody else. Set by the store. */
let seat: () => string | null = () => null;
export function setFloorSeat(read: () => string | null): void {
  seat = read;
}
const seatHeader = (): Record<string, string> => {
  const s = seat();
  return s ? { 'x-flightdeck-seat': s } : {};
};

export const loadFloor = (signal?: AbortSignal): Promise<ApiResult<Floor>> => checked(apiCall(BASE, { headers: seatHeader(), ...(signal ? { signal } : {}) }), FloorShape);
export const loadRequest = (id: string, signal?: AbortSignal): Promise<ApiResult<OneRequest>> => checked(apiCall(requestUrl(id), { headers: seatHeader(), ...(signal ? { signal } : {}) }), OneRequestShape);

export interface NewMessage {
  text: string;
  channel: Channel;
  priority: Priority;
  projects: readonly string[];
  dept: DeptId;
  /** Made once for each message, so sending it twice raises one request. */
  key: string;
}
export const raiseRequest = (m: NewMessage): Promise<ApiResult<OneRequest>> => checked(apiCall(`${BASE}/requests`, { method: 'POST', body: m, headers: seatHeader() }), OneRequestShape);

const act = (id: string, path: string, body: object = {}): Promise<ApiResult<OneRequest>> => checked(apiCall(`${requestUrl(id)}/${path}`, { method: 'POST', body, headers: seatHeader() }), OneRequestShape);

export const pickNeeds = (id: string, ids: readonly string[], together = false) => act(id, 'pick', { ids, ...(together ? { together } : {}) });
/** `since`: when the gate opened, as the person saw it, so nobody signs what they have not read. */
export const signGate = (id: string, g: { gate: GateId; choice: string; note: string; since: number }) => act(id, 'gate', g);
export const answerAgent = (id: string, text: string, askedAt: number) => act(id, 'answer', { text, askedAt });
export const askBuild = (id: string) => act(id, 'build');
export const confirmBuild = (id: string) => act(id, 'confirm');
export const buildMyself = (id: string) => act(id, 'build-myself');
export const sayPushed = (id: string) => act(id, 'pushed');
export const runTests = (id: string, scope: 'smoke' | 'load' | 'all') => act(id, 'test', { scope });
export const holdRequest = (id: string, on: boolean) => act(id, 'hold', { on });
export const switchAgents = (id: string, on: boolean) => act(id, 'agents', { on });
export const takeBack = (id: string, stage: string, note: string) => act(id, 'back', { stage, note });
export const stopRequest = (id: string, reason: string) => act(id, 'stop', { reason });
export const reopenRequest = (id: string) => act(id, 'reopen');

export type FloorSetting =
  | { what: 'agent_paused'; agent: string; paused: boolean }
  | { what: 'agent_ceiling'; agent: string; daily: number; perJob?: number }
  | { what: 'dept_budget'; dept: DeptId; monthly: number }
  | { what: 'dept_policy'; dept: DeptId; policy: BudgetPolicy }
  | { what: 'request_cap'; dept: DeptId; cap: number }
  | { what: 'org_cap'; monthly: number }
  | { what: 'top_up'; dept: DeptId; amount: number }
  | { what: 'decide_top_up'; dept: DeptId; approve: boolean };
export const saveSetting = (s: FloorSetting): Promise<ApiResult<Floor>> => checked(apiCall(`${BASE}/settings`, { method: 'POST', body: s, headers: seatHeader() }), FloorShape);

export const loadDoc = (id: string, doc: string, signal?: AbortSignal): Promise<ApiResult<DocBody>> => checked(apiCall(`${requestUrl(id)}/documents/${encodeURIComponent(doc)}`, { headers: seatHeader(), ...(signal ? { signal } : {}) }), DocBodyShape);
export type FileFormat = 'docx' | 'md' | 'html';
export const downloadDoc = (id: string, doc: string, format: FileFormat): Promise<ApiResult<Blob>> => apiFile(`${requestUrl(id)}/documents/${encodeURIComponent(doc)}/file?format=${format}`, { headers: seatHeader() });
