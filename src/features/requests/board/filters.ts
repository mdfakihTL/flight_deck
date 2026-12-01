import { stepById } from '../../../domain/pipeline';
import type { DeptId, RecipePhase, RequestItem } from '../../../domain/types';
import { isClosed } from '../shared/requestHelpers';
import { primaryAgentId } from '../../../domain/engine/steps';

export type BoardFilter = 'all' | 'mine-to-do' | 'mine' | 'agents' | 'done';

export interface FilterState {
  filter: BoardFilter;
  dept: DeptId | 'all';
  query: string;
}

export const FILTER_LABELS: Record<BoardFilter, string> = {
  all: 'All',
  'mine-to-do': 'Waiting for me',
  mine: 'Mine',
  agents: 'Agents working',
  done: 'Done',
};

export function agentIsWorking(r: RequestItem): boolean {
  return !isClosed(r) && r.stepState === 'working' && Boolean(primaryAgentId(r));
}

export function matchesFilter(r: RequestItem, f: BoardFilter, personaId: string, toDo: Set<string>): boolean {
  switch (f) {
    case 'all':
      return true;
    case 'mine-to-do':
      return toDo.has(r.id);
    case 'mine':
      return r.requesterId === personaId || r.builderId === personaId;
    case 'agents':
      return agentIsWorking(r);
    case 'done':
      return isClosed(r);
    default:
      return true;
  }
}

export function matchesQuery(r: RequestItem, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  return [r.key, r.legacyKey ?? '', r.title, r.summary, ...r.jiraKeys, ...r.projects].some((v) => v.toLowerCase().includes(t));
}

/** Departures order: open requests by due time (soonest first), finished ones last (newest first). */
export function boardOrder(a: RequestItem, b: RequestItem): number {
  const ca = isClosed(a);
  const cb = isClosed(b);
  if (ca !== cb) return ca ? 1 : -1;
  if (ca && cb) return b.stepStartedAt - a.stepStartedAt;
  return a.dueAt - b.dueAt;
}

export function applyFilters(list: RequestItem[], s: FilterState, personaId: string, toDo: Set<string>): RequestItem[] {
  return list
    .filter((r) => matchesFilter(r, s.filter, personaId, toDo))
    .filter((r) => s.dept === 'all' || r.dept === s.dept)
    .filter((r) => matchesQuery(r, s.query))
    .slice()
    .sort(boardOrder);
}

export function countFor(list: RequestItem[], f: BoardFilter, personaId: string, toDo: Set<string>): number {
  return list.filter((r) => matchesFilter(r, f, personaId, toDo)).length;
}

export type StageColumn = RecipePhase | 'done';

export function columnOf(r: RequestItem): StageColumn {
  if (isClosed(r)) return 'done';
  return stepById(r.stepId).recipe;
}
