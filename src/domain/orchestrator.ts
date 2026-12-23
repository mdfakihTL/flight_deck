import type { AgentJobs, Crew, CrewMember, WatchItem } from '../integrations/crewApi';
import { spent, type Pill } from './delivery';

/** What the Orchestrator screen says about the agents and about what needs somebody, as plain functions. */

export function connectedPill(connected: boolean | null): Pill {
  if (connected === null) return { tone: 'neutral', word: 'Could not check' };
  return connected ? { tone: 'good', word: 'Connected' } : { tone: 'bad', word: 'Not connected' };
}

/** "4 done, 1 failed, 2 not used". An answer is not used when a person had moved the request on meanwhile. */
export function jobsLine(j: AgentJobs): string {
  const parts = [...(j.ok > 0 ? [`${j.ok} done`] : []), ...(j.failed > 0 ? [`${j.failed} failed`] : []), ...(j.notUsed > 0 ? [`${j.notUsed} not used`] : [])];
  return parts.length ? parts.join(', ') : 'No jobs';
}

export const averageLine = (ms: number | null): string => (ms === null ? 'Not known yet' : spent(ms));

/** How often it had something from each shared source, this week. */
export function readLine(read: NonNullable<CrewMember['read']>): string {
  if (read.jobs === 0) return 'No jobs this week.';
  return `Of ${read.jobs} ${read.jobs === 1 ? 'job' : 'jobs'}: project memory in ${read.memory}, business context in ${read.context}, earlier requests in ${read.past}.`;
}

const WATCH: Readonly<Record<WatchItem['kind'], Pill>> = {
  failed: { tone: 'bad', word: 'Stuck' },
  silent: { tone: 'warn', word: 'Gone silent' },
  waiting: { tone: 'warn', word: 'Waiting long' },
  jira: { tone: 'warn', word: 'Jira' },
  other: { tone: 'warn', word: 'Look at this' },
};
export const watchPill = (w: Pick<WatchItem, 'kind'>): Pill => WATCH[w.kind];

export const byTeam = (crew: Pick<Crew, 'agents'>, team: CrewMember['team']): CrewMember[] => crew.agents.filter((a) => a.team === team);

/** What Flight Control has in hand right now, in one sentence. */
export function runningLine(o: Crew['orchestrator']): string {
  if (o.running === 0 && o.waiting === 0) return 'No agent job is running. The next one starts as soon as there is work.';
  const wait = o.waiting > 0 ? `, ${o.waiting} ${o.waiting === 1 ? 'waits' : 'wait'} for a place` : '';
  return `${o.running} of ${o.places} places in use${wait}.`;
}
