import { CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { liveRequestPath } from '../../domain/delivery';
import { watchPill } from '../../domain/orchestrator';
import type { WatchItem } from '../../integrations/crewApi';
import { Card, CardHeader } from '../../ui/Card';
import { PillBadge, Stamp } from './bits';

/** Everything that does not move by itself, each one press from its request. Calm when there is nothing. */
export function WatchList({ watch }: { watch: readonly WatchItem[] }) {
  return (
    <Card data-testid="crew-watch" {...(watch.length ? { accent: 'var(--warn)' } : {})}>
      <CardHeader title="What needs somebody" className="mb-2" />
      {watch.length === 0 ? (
        <p className="flex items-center gap-2 text-[14px] text-ink-2" data-testid="crew-calm"><CheckCircle2 size={16} className="text-good-ink" aria-hidden="true" /> Nothing needs you.</p>
      ) : (
        <ul className="divide-y divide-line">
          {watch.map((w) => (
            <li key={`${w.kind}-${w.request}`} className="flex flex-wrap items-start gap-x-3 gap-y-1 py-3" data-testid="crew-watch-item" data-kind={w.kind}>
              <PillBadge pill={watchPill(w)} />
              <div className="min-w-0 flex-1 basis-[220px]">
                {w.request ? <Link to={liveRequestPath(w.request)} className="text-[14px] font-semibold break-words text-ink hover:text-accent hover:underline">{w.title} <span className="font-mono text-[12px] text-muted">{w.request}</span></Link> : <span className="text-[14px] font-semibold text-ink">{w.title}</span>}
                <p className="text-[13.5px] break-words text-ink-2">{w.text} <span className="text-[12.5px] text-muted">Since <Stamp at={w.since} />.</span></p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
