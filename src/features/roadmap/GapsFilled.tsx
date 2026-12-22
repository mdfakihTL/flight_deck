import { ArrowRight, Puzzle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEMO_DATA } from '../../config/demoData';
import { useCanOpen } from '../../store/hooks';
import { Segmented } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { GAPS, type GapArea } from './gapsData';

type Filter = 'All' | GapArea;

/** Missions are part of the guided demo, so that gap is only listed with the demo data on. */
const SHOWN = DEMO_DATA ? GAPS : GAPS.filter((g) => g.id !== 'missions');

const AREA_COLOR: Record<GapArea, string> = {
  Money: 'var(--good)',
  Rules: 'var(--l3)',
  Agents: 'var(--accent)',
  Memory: 'var(--memory)',
  Process: 'var(--platform)',
  People: 'var(--person)',
};

/** "Gaps we filled in this version": the gap, then what FlightDeck adds. Reads GAPS, so items can be appended. */
export function GapsFilled() {
  const canOpen = useCanOpen();
  const [filter, setFilter] = useState<Filter>('All');
  const areas = useMemo(() => Array.from(new Set(SHOWN.map((g) => g.area))), []);
  const shown = filter === 'All' ? SHOWN : SHOWN.filter((g) => g.area === filter);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Segmented<Filter> size="sm" label="Filter gaps by area" value={filter} onChange={setFilter} options={[{ value: 'All', label: `All ${SHOWN.length}` }, ...areas.map((a) => ({ value: a as Filter, label: a }))]} className="max-w-full overflow-x-auto" />
      </div>
      <ol className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
        {shown.map((g) => {
          const n = SHOWN.indexOf(g) + 1;
          return (
            <li key={g.id} className="flex flex-col rounded-2xl border border-line bg-surface p-4 shadow-card">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-3 font-mono text-[12px] font-bold text-ink">{n}</span>
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold tracking-[0.08em] text-muted uppercase">
                  <span className="h-2 w-2 rounded-full" style={{ background: AREA_COLOR[g.area] }} aria-hidden="true" />
                  {g.area}
                  {g.phase && <span className="text-faint">· Phase {g.phase}</span>}
                </span>
              </div>
              <p className="mt-2.5 text-[13px] text-muted">
                <span className="font-bold text-ink-2">The gap: </span>
                {g.gap}
              </p>
              <p className="mt-1.5 flex-1 text-[13.5px] text-ink">
                <span className="font-bold">FlightDeck adds: </span>
                {g.adds}
              </p>
              {g.to && (DEMO_DATA || !g.to.startsWith('/requests/')) && canOpen(g.to) && (
                <Link to={g.to} className={cn('mt-3 inline-flex items-center gap-1 self-start text-[12.5px] font-semibold text-accent hover:underline')}>
                  See it <ArrowRight size={13} aria-hidden="true" />
                </Link>
              )}
            </li>
          );
        })}
      </ol>
      <p className="mt-3 flex items-center gap-2 text-[12.5px] text-muted">
        <Puzzle size={14} aria-hidden="true" /> Gaps were found by reading the Blueprint (20 Nov), the jury response (26 Nov) and the project graph design (30 Nov) side by side.
      </p>
    </div>
  );
}
