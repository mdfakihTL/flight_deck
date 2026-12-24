import { LayoutGroup, motion } from 'framer-motion';
import { Bot, CheckCircle2, OctagonX, UserRound } from 'lucide-react';
import { memo, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { StatusPill } from '../../../components/badges';
import { endedEarly, endedWhere } from '../../../domain/ended';
import { RECIPE } from '../../../domain/pipeline';
import { HOUR } from '../../../domain/time';
import type { RequestItem } from '../../../domain/types';
import { waitingOn } from '../../../store/selectors';
import { useNames, useNow, usePlain } from '../../../store/hooks';
import { PersonAvatar } from '../../../ui/Avatar';
import { cn } from '../../../ui/cn';
import { dueText } from '../shared/requestHelpers';
import { columnOf, type StageColumn } from './filters';

const COLUMNS: { id: StageColumn; label: string; plain: string }[] = [
  ...RECIPE.map((r) => ({ id: r.id as StageColumn, label: r.label, plain: r.plain })),
  { id: 'done', label: 'Done', plain: 'Live and learned from, or ended on the way.' },
];

interface CardProps {
  request: RequestItem;
  nowHour: number;
  names: Record<string, string>;
}

const StageCard = memo(function StageCard({ request: r, nowHour, names }: CardProps) {
  const w = waitingOn(r, names);
  const plain = usePlain();
  const due = dueText(r, nowHour * HOUR);
  const early = endedEarly(r) !== null;
  const I = w.who === 'agent' ? Bot : w.who === 'person' ? UserRound : early ? OctagonX : CheckCircle2;
  return (
    <motion.div layout layoutId={`stage-${r.id}`} transition={{ type: 'spring', stiffness: 260, damping: 30 }}>
      <Link to={`/requests/${r.id}`} className="block rounded-2xl border border-line bg-surface p-3 shadow-card transition-[border-color,transform] hover:-translate-y-0.5 hover:border-line-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11.5px] font-bold text-muted">{r.key}</span>
          <PersonAvatar id={r.requesterId} size="xs" />
        </div>
        <div className="mt-1 line-clamp-2 text-[13.5px] leading-snug font-semibold text-ink">{r.title}</div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <StatusPill status={r.status} outcome={r.outcome} />
          {due.late && <span className="text-[11.5px] font-semibold text-bad-ink">{due.text}</span>}
        </div>
        <div className="mt-2 flex items-center gap-1.5 text-[12px] text-ink-2">
          <I size={13} className={w.who === 'agent' ? 'text-agent' : w.who === 'person' ? 'text-person' : early ? 'text-muted' : 'text-good'} aria-hidden="true" />
          <span className="truncate">{endedWhere(r) || plain(w.text)}</span>
        </div>
      </Link>
    </motion.div>
  );
});

/** Kanban by the 5-part recipe. Cards glide to the next column as work moves. */
export function StageBoard({ requests }: { requests: RequestItem[] }) {
  const names = useNames();
  const nowHour = Math.floor(useNow() / HOUR);
  const byColumn = useMemo(() => {
    const map = new Map<StageColumn, RequestItem[]>(COLUMNS.map((c) => [c.id, []]));
    for (const r of requests) map.get(columnOf(r))?.push(r);
    return map;
  }, [requests]);
  return (
    <LayoutGroup>
      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-270 grid-cols-6 gap-3">
          {COLUMNS.map((c) => {
            const list = byColumn.get(c.id) ?? [];
            return (
              <section key={c.id} className={cn('flex min-h-80 flex-col rounded-2xl border border-line bg-surface-2 p-2.5', c.id === 'done' && 'opacity-90')} aria-label={c.label}>
                <header className="mb-2 px-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-[15px] font-bold text-ink">{c.label}</h3>
                    <span className="rounded-full bg-surface-3 px-2 text-[11.5px] font-bold text-ink-2 tabular-nums">{list.length}</span>
                  </div>
                  <p className="text-[11.5px] text-muted">{c.plain}</p>
                </header>
                <div className="flex flex-col gap-2">
                  {list.map((r) => (
                    <StageCard key={r.id} request={r} nowHour={nowHour} names={names} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </LayoutGroup>
  );
}
