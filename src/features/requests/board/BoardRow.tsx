import { AlertTriangle, Bot, UserRound } from 'lucide-react';
import { memo } from 'react';
import { Link } from 'react-router-dom';
import { StatusPill } from '../../../components/badges';
import { StepTrack } from '../../../components/StepTrack';
import { endedWhere } from '../../../domain/ended';
import { rupees } from '../../../domain/format';
import { STEPS } from '../../../domain/pipeline';
import { HOUR } from '../../../domain/time';
import type { Era, RequestItem } from '../../../domain/types';
import { usePlain } from '../../../store/hooks';
import { waitingOn } from '../../../store/selectors';
import { PersonAvatar } from '../../../ui/Avatar';
import { cn } from '../../../ui/cn';
import { FlipBox } from '../shared/FlipBox';
import { KeyChips } from '../shared/KeyChips';
import { CHANNEL_WORDS, deptName, dueText, isClosed, personName, stepIndex } from '../shared/requestHelpers';

export const BOARD_GRID = 'xl:grid-cols-[122px_minmax(170px,1.9fr)_118px_minmax(110px,0.9fr)_minmax(130px,1.15fr)_84px_56px]';

export interface BoardRowProps {
  request: RequestItem;
  era: Era;
  /** Demo time rounded to the hour, so rows only re-render when something visible changes. */
  nowHour: number;
  names: Record<string, string>;
  highlight?: boolean;
}

function WaitingOn({ request, names }: { request: RequestItem; names: Record<string, string> }) {
  const w = waitingOn(request, names);
  const plain = usePlain();
  const I = w.who === 'agent' ? Bot : UserRound;
  return (
    <FlipBox flipKey={w.text} className="min-w-0">
      <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-ink-2">
        {w.who !== 'none' && (
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md" style={{ background: `color-mix(in srgb, ${w.who === 'agent' ? 'var(--agent)' : 'var(--person)'} 18%, transparent)` }} title={w.who === 'agent' ? 'An agent is working' : 'Waiting for a person'}>
            <I size={12} className={w.who === 'agent' ? 'text-agent' : 'text-person'} aria-hidden="true" />
          </span>
        )}
        <span className="truncate">{plain(w.text)}</span>
      </span>
    </FlipBox>
  );
}

function BoardRowInner({ request: r, era, nowHour, names, highlight }: BoardRowProps) {
  const now = nowHour * HOUR;
  const due = dueText(r, now);
  const closed = isClosed(r);
  const i = stepIndex(r.stepId);
  return (
    <Link
      to={`/requests/${r.id}`}
      className={cn(
        'group grid grid-cols-1 gap-x-4 gap-y-2 border-b border-line px-4 py-3 transition-colors last:border-b-0 hover:bg-surface-2 xl:items-center',
        BOARD_GRID,
        highlight && 'bg-[color-mix(in_srgb,var(--accent)_7%,transparent)]',
        closed && 'opacity-75',
      )}
      aria-label={`${r.key}: ${r.title}`}
    >
      <div className="flex items-center justify-between gap-2 xl:block">
        <KeyChips request={r} era={era} limit={2} />
        <span className="xl:hidden">
          <FlipBox flipKey={r.status}>
            <StatusPill status={r.status} outcome={r.outcome} />
          </FlipBox>
        </span>
      </div>
      <div className="min-w-0">
        <div className="truncate text-[14.5px] font-semibold text-ink group-hover:text-accent">{r.title}</div>
        <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[12.5px] text-muted">
          <PersonAvatar id={r.requesterId} size="xs" />
          <span className="truncate">
            {personName(r.requesterId)} · {deptName(r.dept)} · via {CHANNEL_WORDS[r.channel]}
          </span>
        </div>
      </div>
      <div className="hidden xl:block">
        <FlipBox flipKey={r.status}>
          <StatusPill status={r.status} outcome={r.outcome} />
        </FlipBox>
      </div>
      <div className="min-w-0">
        <StepTrack request={r} size="sm" />
        <div className="mt-1 truncate text-[11.5px] text-muted">
          {closed ? endedWhere(r) || (r.outcome ?? 'Closed') : `Step ${i + 1} of ${STEPS.length} · ${STEPS[i]?.label ?? ''}`}
          {r.reworkCount > 0 && ` · ↺ ${r.reworkCount}`}
        </div>
      </div>
      <WaitingOn request={r} names={names} />
      <div className={cn('flex items-center gap-1 text-[12.5px] font-semibold whitespace-nowrap', due.late ? 'text-bad-ink' : 'text-ink-2')}>
        {due.late && <AlertTriangle size={13} aria-hidden="true" />}
        <span className="text-muted xl:hidden">Due&nbsp;</span>
        {due.text}
      </div>
      <div className="font-mono text-[12.5px] text-ink-2 tabular-nums xl:text-right">
        <span className="font-sans text-muted xl:hidden">Cost so far&nbsp;</span>
        {rupees(r.cost)}
      </div>
    </Link>
  );
}

export const BoardRow = memo(BoardRowInner);
