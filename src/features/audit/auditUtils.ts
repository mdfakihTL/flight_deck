import { fmtDayTime } from '../../domain/time';
import type { AuditEntry, Level, RequestItem } from '../../domain/types';

/** Pure helpers for the black box: filtering, counting, CSV export (no React). */

export type ActorFilter = 'all' | 'person' | 'agent' | 'system';
export type ResultFilter = 'all' | 'ok' | 'blocked' | 'pending' | 'undone';
export type LevelFilter = 'all' | `${Level}`;

export interface AuditFilter {
  actor: ActorFilter;
  result: ResultFilter;
  level: LevelFilter;
  controlOnly: boolean;
  query: string;
}

export const EMPTY_FILTER: AuditFilter = { actor: 'all', result: 'all', level: 'all', controlOnly: false, query: '' };

export function filterAudit(entries: AuditEntry[], f: AuditFilter, names: Record<string, string>): AuditEntry[] {
  const q = f.query.trim().toLowerCase();
  return entries.filter((e) => {
    if (f.actor !== 'all' && e.actorKind !== f.actor) return false;
    if (f.result !== 'all' && e.result !== f.result) return false;
    if (f.level !== 'all' && String(e.level ?? '') !== f.level) return false;
    if (f.controlOnly && !e.control) return false;
    if (!q) return true;
    const hay = [e.action, e.target, e.detail, e.control, e.role, e.actor, names[e.actor]].filter(Boolean).join(' ').toLowerCase();
    return hay.includes(q);
  });
}

/** Decisions a person made: gates, keys, approvals, picks, answers. */
export function isDecision(e: AuditEntry): boolean {
  if (e.actorKind !== 'person' || e.result === 'blocked') return false;
  return /^H\d|Turned the|Approved|Refused|Answered|picked|Accept/i.test(e.action);
}

export interface AuditCounts {
  total: number;
  blocked: number;
  safeguards: number;
  decisions: number;
  byControl: { control: string; count: number }[];
}

export function auditCounts(entries: AuditEntry[]): AuditCounts {
  const byControl = new Map<string, number>();
  for (const e of entries) if (e.control) byControl.set(e.control, (byControl.get(e.control) ?? 0) + 1);
  return {
    total: entries.length,
    blocked: entries.filter((e) => e.result === 'blocked').length,
    safeguards: entries.filter((e) => Boolean(e.control)).length,
    decisions: entries.filter(isDecision).length,
    byControl: Array.from(byControl.entries())
      .map(([control, count]) => ({ control, count }))
      .sort((a, b) => a.control.localeCompare(b.control)),
  };
}

/** Request key (and old TDRF key) → request id, so a target can link to its case file. */
export function requestKeyIndex(requests: RequestItem[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const r of requests) {
    map.set(r.key, r.id);
    if (r.legacyKey) map.set(r.legacyKey, r.id);
    for (const k of r.jiraKeys) if (!map.has(k)) map.set(k, r.id);
  }
  return map;
}

/**
 * One CSV cell: quoted when it holds a comma, quote or line break (quotes doubled), and
 * defused when it starts like a spreadsheet formula (=, +, -, @, tab, CR), so an exported
 * log can't run anything when someone opens it.
 */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export const CSV_COLUMNS = ['time_iso', 'time_ist', 'actor_id', 'actor', 'actor_kind', 'role', 'action', 'target', 'level', 'result', 'control', 'detail'] as const;

export function auditToCsv(entries: AuditEntry[], names: Record<string, string>): string {
  const rows = entries.map((e) =>
    [
      new Date(e.at).toISOString(),
      fmtDayTime(e.at),
      e.actor,
      names[e.actor] ?? e.actor,
      e.actorKind,
      e.role ?? '',
      e.action,
      e.target ?? '',
      e.level === undefined ? '' : `L${e.level}`,
      e.result,
      e.control ?? '',
      e.detail ?? '',
    ]
      .map(csvCell)
      .join(','),
  );
  return [CSV_COLUMNS.join(','), ...rows].join('\r\n');
}
