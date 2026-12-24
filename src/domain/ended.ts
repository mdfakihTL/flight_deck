import { STEPS } from './pipeline';
import type { RequestItem, StepDef } from './types';

/** How a request ended when it never went live. One rule for every screen, so none of them shows a stopped request as delivered. */

export const RELEASED = 'Released and closed';
const STOPPED = 'Stopped';
const LAST = STEPS[STEPS.length - 1]?.id;

export type Ending = Pick<RequestItem, 'status' | 'stepId' | 'stepStartedAt'> & { outcome?: string };

export interface EndedEarly {
  word: 'Stopped' | 'Not taken up' | 'Closed';
  /** The step it had come to, and its place in the journey. Null and -1 when that is not known. */
  step: StepDef | null;
  index: number;
  at: number;
}

export const wasStopped = (r: Pick<RequestItem, 'status'> & { outcome?: string }): boolean => r.status === 'not_taken' && r.outcome === STOPPED;

/** Null while it is open, and for a request that was released. */
export function endedEarly(r: Ending): EndedEarly | null {
  if (r.status !== 'not_taken' && r.status !== 'closed') return null;
  if (r.status === 'closed' && (r.outcome === undefined || r.outcome === RELEASED)) return null;
  // The last step is only for what was released: a server that names it here does not know where this one ended.
  const index = r.stepId === LAST ? -1 : STEPS.findIndex((s) => s.id === r.stepId);
  return { word: wasStopped(r) ? STOPPED : r.status === 'not_taken' ? 'Not taken up' : 'Closed', step: STEPS[index] ?? null, index, at: r.stepStartedAt };
}

/** "Stopped at step 11 of 15". Empty for a request that is open or was released. */
export function endedWhere(r: Ending): string {
  const e = endedEarly(r);
  if (!e) return '';
  return e.step ? `${e.word} at step ${e.index + 1} of ${STEPS.length}` : e.word;
}
