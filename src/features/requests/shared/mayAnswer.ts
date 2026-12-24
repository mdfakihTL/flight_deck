import type { Persona, RequestItem } from '../../../domain/types';

/** Who may answer an agent's question: the role it was sent to, or the person who asked for all this. Pure. */
export function mayAnswer(r: RequestItem, persona: Persona): boolean {
  const q = r.question;
  if (!q) return false;
  const asked = persona.id === r.requesterId;
  if (r.stepId === 'research' && asked) return true;
  if (q.toRole === 'requester') return asked;
  return persona.role === q.toRole || (q.toRole === 'developer' && persona.role === 'tech_lead');
}
