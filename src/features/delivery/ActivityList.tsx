import { ChevronDown } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { activityDetail, activityMatches, byDay, liveRequestPath, type ActivityFilter } from '../../domain/delivery';
import { fmtClock, fmtDay } from '../../domain/time';
import type { ActivityLine } from '../../integrations/deliveryApi';
import { useExpert } from '../../store/hooks';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Segmented } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { WhoIcon } from './bits';

const FILTERS: { value: ActivityFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'people', label: 'People' },
  { value: 'agents', label: 'Agents' },
  { value: 'jira', label: 'From Jira' },
];
const FIRST = { simple: 6, expert: 20 } as const;

function Entry({ line, withTitle }: { line: ActivityLine; withTitle: boolean }) {
  const [open, setOpen] = useState(false);
  const more = activityDetail(line);
  return (
    <li className="flex gap-3 py-2.5" data-testid="activity-line" data-kind={line.kind} data-via={line.via}>
      <WhoIcon by={line.by} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-[13.5px] font-semibold text-ink">{line.name}</span>
          {line.via === 'jira' && <Badge tone="accent">in Jira</Badge>}
          <time className="ml-auto text-[12px] text-faint" dateTime={new Date(line.at).toISOString()}>{fmtClock(line.at)}</time>
        </div>
        <p className="text-[13.5px] break-words text-ink-2">{line.text}</p>
        {line.data?.heard === false && <p className="mt-0.5 text-[12.5px] text-warn-ink" data-testid="activity-unheard">Not read by the agents: this Jira account is not linked to a seat.</p>}
        {withTitle && (
          <Link to={liveRequestPath(line.requestId)} className="block text-[12.5px] font-semibold text-accent hover:underline">
            {line.requestId}{line.title ? `: ${line.title}` : ''}
          </Link>
        )}
        {more.length > 0 && (
          <>
            <button type="button" className="mt-0.5 inline-flex items-center gap-1 text-[12.5px] font-semibold text-muted hover:text-ink" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
              {open ? 'Hide' : `Show ${more.length === 1 ? 'it' : `all ${more.length}`}`}
              <ChevronDown size={12} className={cn('transition-transform', open && 'rotate-180')} aria-hidden="true" />
            </button>
            {open && (
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12.5px] text-ink-2">
                {more.map((t, i) => <li key={i} className="break-words">{t}</li>)}
              </ul>
            )}
          </>
        )}
      </div>
    </li>
  );
}

/** Everything that happened, newest first, by day: who did it (a person, an agent or Flight Control) and whether it came from Jira. */
export function ActivityList({ lines, withTitle = false }: { lines: readonly ActivityLine[]; withTitle?: boolean }) {
  const expert = useExpert();
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [all, setAll] = useState(false);
  const kept = useMemo(() => lines.filter((l) => activityMatches(l, filter)), [lines, filter]);
  const first = expert ? FIRST.expert : FIRST.simple;
  const days = useMemo(() => {
    const newest = [...kept].sort((a, b) => b.at - a.at);
    return byDay(all ? newest : newest.slice(0, first), fmtDay);
  }, [kept, all, first]);

  return (
    <div data-testid="activity">
      {(expert || all) && <Segmented className="mb-2 max-w-full overflow-x-auto" size="sm" label="Show activity by" value={filter} options={FILTERS} onChange={setFilter} />}
      {kept.length === 0 && <p className="py-4 text-[13.5px] text-muted">{lines.length === 0 ? 'Nothing has happened yet.' : 'Nothing of that kind yet.'}</p>}
      {days.map((d) => (
        <section key={d.day} aria-label={d.day}>
          <h4 className="mt-2 text-[11.5px] font-bold tracking-[0.08em] text-faint uppercase">{d.day}</h4>
          <ul className="divide-y divide-line/70">
            {d.lines.map((l) => <Entry key={l.id} line={l} withTitle={withTitle} />)}
          </ul>
        </section>
      ))}
      {!all && kept.length > first && (
        <Button size="sm" variant="ghost" className="mt-1 w-full" onClick={() => setAll(true)} data-testid="activity-all">Show all {kept.length}</Button>
      )}
    </div>
  );
}
