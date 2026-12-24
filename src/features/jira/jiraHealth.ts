import type { JiraLink } from '../../integrations/jiraApi';
import type { Tone } from '../../ui/Badge';

/** Longer than this without a good look at Jira is worth saying. */
const QUIET_MS = 60 * 60_000;

/** Whether FlightDeck and Jira are in step, in two or three words. Pure. */
export function jiraHealth(state: JiraLink['state'], now: number): { tone: Tone; word: string } {
  if (!state || state.lastOkAt === null) return state?.lastError ? { tone: 'bad', word: 'Not in step' } : { tone: 'neutral', word: 'Not synced yet' };
  if (state.lastError && (state.lastErrorAt ?? 0) > state.lastOkAt) return { tone: 'bad', word: 'Not in step' };
  return now - state.lastOkAt > QUIET_MS ? { tone: 'warn', word: 'Quiet for a while' } : { tone: 'good', word: 'In step' };
}
