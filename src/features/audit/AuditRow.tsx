import { CheckCircle2, Hourglass, OctagonX, Undo2 } from 'lucide-react';
import { memo } from 'react';
import { Link } from 'react-router-dom';
import { ROLES } from '../../domain/roles';
import { fmtDayTime } from '../../domain/time';
import type { AuditEntry } from '../../domain/types';
import { ActorKindTag, LevelBadge } from '../../components/badges';
import { ActorAvatar } from '../../ui/Avatar';
import { Badge } from '../../ui/Badge';
import { TimeAgo, Tip } from '../../ui/Layout';
import { CONTROL_INFO } from './controlInfo';

const RESULT = {
  ok: { icon: CheckCircle2, word: 'Done', color: 'var(--good)' },
  blocked: { icon: OctagonX, word: 'Blocked', color: 'var(--bad)' },
  pending: { icon: Hourglass, word: 'Waiting', color: 'var(--warn)' },
  undone: { icon: Undo2, word: 'Undone', color: 'var(--faint)' },
} as const;

export function ResultWord({ result }: { result: AuditEntry['result'] }) {
  const r = RESULT[result];
  const I = r.icon;
  return (
    <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold whitespace-nowrap text-ink-2">
      <I size={14} style={{ color: r.color }} aria-hidden="true" />
      {r.word}
    </span>
  );
}

/** Columns: when, who, what, on, level, outcome, safeguard. Simple view's level chips are words, so that column is wider. */
export function auditGrid(expert: boolean): string {
  return expert
    ? 'md:grid md:grid-cols-[118px_minmax(150px,210px)_minmax(0,1fr)_minmax(0,140px)_52px_92px_64px] md:items-center md:gap-3'
    : 'md:grid md:grid-cols-[118px_minmax(150px,210px)_minmax(0,1fr)_minmax(0,140px)_136px_92px_64px] md:items-center md:gap-3';
}

/** Keys and ids (TDRF-1053, fees_api) read as code; sentences ("every project · Development") don't. */
export function looksLikeId(text: string): boolean {
  return !/\s/.test(text);
}

export interface AuditRowProps {
  entry: AuditEntry;
  name: string;
  requestId?: string;
  expert: boolean;
  plain: (text: string) => string;
}

/** One line of the flight recorder: when, who, what, on what, how risky, how it ended, which safeguard. */
export const AuditRow = memo(function AuditRow({ entry: e, name, requestId, expert, plain }: AuditRowProps) {
  const control = e.control ? CONTROL_INFO[e.control] : undefined;
  return (
    <li className={`flex flex-col gap-1.5 px-4 py-3 transition-colors hover:bg-surface-2 ${auditGrid(expert)}`}>
      <div className="flex items-center gap-2 md:block">
        <TimeAgo at={e.at} className="text-[12.5px] font-semibold text-ink-2" />
        <div className="text-[11.5px] text-faint md:mt-0.5">{fmtDayTime(e.at)}</div>
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <ActorAvatar id={e.actor} size="sm" />
        <div className="min-w-0">
          <div className="truncate text-[13px] font-bold text-ink">{name}</div>
          <div className="flex items-center gap-1.5">
            <span className="scale-90 origin-left">
              <ActorKindTag kind={e.actorKind} />
            </span>
            {e.role && <span className="truncate text-[11.5px] text-muted">{ROLES[e.role].short}</span>}
          </div>
        </div>
      </div>
      <div className="min-w-0">
        <div className="text-[13.5px] leading-snug text-ink">{plain(e.action)}</div>
        {e.detail && <div className="mt-0.5 text-[12px] leading-snug text-muted">{e.detail}</div>}
      </div>
      <div className="min-w-0 text-[12.5px]">
        {e.target ? (
          requestId ? (
            <Link to={`/requests/${requestId}`} className="font-mono font-semibold text-accent hover:underline">
              {e.target}
            </Link>
          ) : (
            <span className={looksLikeId(e.target) ? 'block truncate font-mono text-ink-2' : 'line-clamp-2 leading-snug text-ink-2'} title={e.target}>
              {e.target}
            </span>
          )
        ) : (
          <span className="hidden text-faint md:inline">—</span>
        )}
      </div>
      <div>{e.level !== undefined ? <LevelBadge level={e.level} /> : <span className="hidden text-faint md:inline">—</span>}</div>
      <div>
        <ResultWord result={e.result} />
      </div>
      <div>
        {e.control ? (
          <Tip text={control ? `${e.control}: ${control.label}` : e.control}>
            <Badge tone="good">{e.control}</Badge>
          </Tip>
        ) : (
          <span className="hidden text-faint md:inline">—</span>
        )}
      </div>
    </li>
  );
});
