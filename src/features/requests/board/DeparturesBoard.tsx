import { motion } from 'framer-motion';
import { Diamond, Plane, Radio } from 'lucide-react';
import { fmtClock, fmtDay, HOUR } from '../../../domain/time';
import type { Era, RequestItem } from '../../../domain/types';
import { useNames, useNow } from '../../../store/hooks';
import { cn } from '../../../ui/cn';
import { BOARD_GRID, BoardRow } from './BoardRow';

const HEADERS = ['Request', 'What', 'Status', 'Journey', 'Waiting on', 'Due', 'Cost'];

function BoardClock() {
  const now = useNow();
  return (
    <span className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-2.5 py-1 font-mono text-[12.5px] text-ink">
      <span className="relative flex h-2 w-2">
        <span className="absolute inset-0 animate-ping rounded-full bg-good opacity-60" />
        <span className="relative h-2 w-2 rounded-full bg-good" />
      </span>
      {fmtDay(now)} · {fmtClock(now)} IST
    </span>
  );
}

/**
 * The departures board: every request is a flight. It is always drawn in the Night palette
 * (a dark board reads like an airport in both themes), with split-flap status changes.
 */
export function DeparturesBoard({ requests, era, highlightIds }: { requests: RequestItem[]; era: Era; highlightIds?: Set<string> }) {
  const names = useNames();
  const now = useNow();
  const nowHour = Math.floor(now / HOUR);
  return (
    <div data-theme="night" className="overflow-hidden rounded-3xl border border-line bg-surface text-ink shadow-pop">
      <div className="relative flex flex-wrap items-center gap-3 border-b border-line bg-[linear-gradient(180deg,var(--surface-3),var(--surface))] px-4 py-3.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-warn text-[#1a1200]">
          <Plane size={18} className="-rotate-12" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-display text-[19px] font-extrabold tracking-[0.02em] text-ink uppercase">Departures</div>
          <div className="text-[12.5px] text-muted">Every request is a flight. It leaves when the ask is clear and lands in production.</div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[12px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Diamond size={12} className="text-person" aria-hidden="true" /> a person decides
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-5 rounded-full bg-agent" aria-hidden="true" /> agents work
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Radio size={12} className="text-good" aria-hidden="true" /> live
          </span>
          <BoardClock />
        </div>
      </div>
      <div className={cn('hidden gap-x-4 border-b border-line bg-surface-2 px-4 py-2 font-mono text-[11px] font-bold tracking-[0.14em] text-faint uppercase xl:grid', BOARD_GRID)} aria-hidden="true">
        {HEADERS.map((h, i) => (
          <span key={h} className={cn(i === HEADERS.length - 1 && 'text-right')}>
            {h}
          </span>
        ))}
      </div>
      <motion.div layout="position">
        {requests.map((r) => (
          <BoardRow key={r.id} request={r} era={era} nowHour={nowHour} names={names} highlight={highlightIds?.has(r.id)} />
        ))}
      </motion.div>
      {requests.length === 0 && <div className="px-4 py-10 text-center text-sm text-muted">No requests match. Try another filter.</div>}
    </div>
  );
}
