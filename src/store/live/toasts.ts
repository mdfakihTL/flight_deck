import type { Toast } from '../../domain/engine/state';
import { STEPS, stepById } from '../../domain/pipeline';
import type { RequestItem } from '../../domain/types';

/** What the person hears after a decision went through, in the same words as on the demo floor. Pure. */

const isOver = (r: RequestItem): boolean => r.status === 'closed' || r.status === 'not_taken';

export function afterGate(before: RequestItem, after: RequestItem, choice: string): Toast {
  const step = stepById(before.stepId);
  const gate = step.gate ?? 'The gate';
  if (choice !== step.options?.[0]) return { tone: 'info', title: `${gate}: ${choice}`, body: 'Flight Control moved the request and told everyone involved.' };
  if (after.stepId === before.stepId && !isOver(after)) {
    const open = step.signatures?.filter((g) => !after.approvals.some((a) => a.signatureKey === g.key)).map((g) => g.label).join(' + ');
    return { tone: 'good', title: 'Signed', body: open ? `Your signature is in. ${gate} still needs ${open}.` : 'Your signature is in.' };
  }
  const next = STEPS[STEPS.findIndex((s) => s.id === before.stepId) + 1];
  return { tone: 'good', title: `${gate} passed`, body: next ? `Next: ${next.label.toLowerCase()}.` : 'Done.' };
}

export function afterPick(after: RequestItem, picked: number, together = false): Toast {
  if (isOver(after)) return { tone: 'info', title: 'Nothing new to file', body: 'The case file links what already exists.' };
  if (together) return { tone: 'good', title: 'Submitted as one request', body: `All ${picked} stay in this case file. The Requirements agent is researching.` };
  return { tone: 'good', title: `${picked} item${picked === 1 ? '' : 's'} submitted`, body: 'Each one has its own case file now. The Requirements agent is researching.' };
}

/** The server said no, or did not answer. */
export function refused(r: { status: number; code: string; message: string }): Toast {
  if (r.status === 0) return { tone: 'warn', title: 'No answer from the server', body: `${r.message} It may still have arrived: the page is checking.` };
  if (r.code === 'own_work') return { tone: 'warn', title: 'Blocked: that’s your own work', body: r.message };
  return { tone: 'warn', title: 'That did not go through', body: r.message };
}
