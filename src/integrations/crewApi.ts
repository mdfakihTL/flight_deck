import { z } from 'zod';
import { apiCall, type ApiResult } from './api';
import { BASE, checked, Home, listOf, time, webUrl } from './deliveryShapes';

/** What the orchestrator, Flight Control, sees of every agent and request, and earlier requests like the one being written. */

const Jobs = z.object({ ok: z.number(), failed: z.number(), notUsed: z.number().default(0) });
export type AgentJobs = z.output<typeof Jobs>;

const Member = z.object({
  id: z.string(), name: z.string(), team: z.enum(['delivery', 'radar']), does: z.string().default(''), jobs: z.array(z.string()).default([]), model: z.string().default(''),
  /** What it can look up by itself, and how often it did this week. */
  tools: listOf(z.object({ name: z.string(), plain: z.string(), ready: z.boolean().default(true), uses: z.number().default(0) })),
  /** Its own instructions. The house rules, the same for all, come after them. */
  instructions: z.string().default(''),
  /** Null when Open WebUI could not be asked. */
  connected: z.boolean().nullable().default(null),
  now: listOf(z.object({ request: z.string(), title: z.string(), job: z.string(), since: time })),
  queued: z.number().default(0), today: Jobs, week: Jobs, averageMs: z.number().nullable().default(null), rewrites: z.number().default(0),
  read: z.object({ jobs: z.number(), memory: z.number(), context: z.number(), past: z.number() }).nullable().default(null),
  last: z.object({ at: time, ok: z.boolean(), request: z.string().nullable().default(null), error: z.string().nullable().default(null) }).nullable().default(null),
});
export type CrewMember = z.output<typeof Member>;

/** A kind this page does not know yet still shows, as something to look at. */
const Watch = z.object({ kind: z.enum(['silent', 'failed', 'waiting', 'jira', 'other']).catch('other'), request: z.string().default(''), title: z.string(), text: z.string(), since: time });
export type WatchItem = z.output<typeof Watch>;

/** A project FlightDeck knows because a request started it. Repository and address are empty for a seat that does not see code. */
const Project = z.object({
  name: z.string(), about: z.string().default(''), home: z.string(), repository: z.string().default(''), url: webUrl.nullable().catch(null), branch: z.string().nullable().default(null), inTeamMemory: z.boolean().default(false),
});
export type CrewProject = z.output<typeof Project>;

const Crew = z.object({
  orchestrator: z.object({
    name: z.string(), what: z.string().default(''), running: z.number(), waiting: z.number(), places: z.number(),
    limits: z.object({ jobsToday: z.number(), jobsADay: z.number(), perRequest: z.number(), perPerson: z.number(), tries: z.number(), sendsBack: z.number() }),
  }),
  agents: listOf(Member),
  watch: listOf(Watch),
  repository: z.string().nullable().default(null),
  homes: listOf(Home),
  projects: listOf(Project),
});
export type Crew = z.output<typeof Crew>;

export const loadCrew = (signal?: AbortSignal): Promise<ApiResult<Crew>> => checked(apiCall(`${BASE}/crew`, signal ? { signal } : {}), Crew);

const Alike = z.object({ id: z.string(), title: z.string(), stage: z.string().default(''), stageLabel: z.string(), askedByName: z.string(), createdAt: time, mayOpen: z.boolean().default(false) });
export type AlikeRequest = z.output<typeof Alike>;

/** Earlier requests that look like this one. Asked while a person types, so it never holds anything up. */
export const findSimilar = (title: string, text: string, signal?: AbortSignal): Promise<ApiResult<{ similar: AlikeRequest[] }>> =>
  checked(apiCall(`${BASE}/similar`, { method: 'POST', body: { title, text }, ...(signal ? { signal } : {}) }), z.object({ similar: listOf(Alike) }));
