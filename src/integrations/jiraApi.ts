import { z } from 'zod';
import { apiCall, type ApiResult } from './api';
import { checked, listOf } from './checked';

/** The link between FlightDeck and one Jira project. Super admin only; the server checks that again. */

const BASE = '/api/delivery';
const time = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'not a time').transform((s) => Date.parse(s));

const Link = z.object({
  connected: z.boolean(), missing: z.array(z.string()).default([]), problem: z.string().nullable().default(null),
  seats: listOf(z.object({ id: z.number(), name: z.string(), role: z.string() })),
  people: listOf(z.object({ accountId: z.string(), name: z.string(), userId: z.number().nullable() })),
  projectKey: z.string().default(''), projectUrl: z.string().url().optional(), webhook: z.boolean().default(false), everySeconds: z.number().default(0),
  state: z.object({ lastOkAt: time.nullable(), lastError: z.string().nullable(), lastErrorAt: time.nullable() }).nullable(),
});
export type JiraLink = z.output<typeof Link>;
const Synced = z.object({ ran: z.boolean(), read: z.number(), wrote: z.number(), problems: z.array(z.string()).default([]) });
export type SyncResult = z.output<typeof Synced>;

export const loadJiraLink = (signal?: AbortSignal): Promise<ApiResult<JiraLink>> => checked(apiCall(`${BASE}/jira`, signal ? { signal } : {}), Link);
export const linkJiraPerson = (accountId: string, userId: number | null): Promise<ApiResult<{ accountId: string; userId: number | null }>> =>
  checked(apiCall(`${BASE}/jira/people`, { method: 'POST', body: { accountId, userId } }), z.object({ accountId: z.string(), userId: z.number().nullable() }));
export const syncJira = (): Promise<ApiResult<SyncResult>> => checked(apiCall(`${BASE}/jira/sync`, { method: 'POST' }), Synced);
