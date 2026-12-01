import { Bot, Hourglass, UserRound } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { StatusPill } from '../../components/badges';
import { StepTrack } from '../../components/StepTrack';
import type { RequestItem } from '../../domain/types';
import { isOpenRequest, waitingOn } from '../../store/selectors';
import { useNames, usePersona } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { Card, CardHeader } from '../../ui/Card';

/** Requests this person raised or is building that wait on someone else (an agent or a colleague). */
export function WaitingOnOthers({ excludeIds }: { excludeIds: Set<string> }) {
  const requests = useStore((s) => s.sim.requests);
  const persona = usePersona();
  const names = useNames();
  const mine = useMemo<RequestItem[]>(
    () => requests.filter((r) => isOpenRequest(r) && (r.requesterId === persona.id || r.builderId === persona.id) && !excludeIds.has(r.id)).sort((a, b) => a.dueAt - b.dueAt),
    [requests, persona.id, excludeIds],
  );
  if (mine.length === 0) return null;
  return (
    <Card>
      <CardHeader icon={<Hourglass size={17} />} eyebrow="Waiting on others" title={`${mine.length} of yours are moving without you`} subtitle="Requests you asked for or are building. Nothing to do: this is where they are." />
      <ul className="divide-y divide-line">
        {mine.map((r) => {
          const w = waitingOn(r, names);
          const I = w.who === 'agent' ? Bot : UserRound;
          return (
            <li key={r.id}>
              <Link to={`/requests/${r.id}`} className="grid gap-2 py-2.5 transition-colors hover:bg-surface-2 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] sm:items-center sm:px-2">
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-semibold text-ink">{r.title}</span>
                  <span className="font-mono text-[11.5px] text-muted">{r.key}</span>
                </span>
                <span className="min-w-0">
                  <StepTrack request={r} size="sm" />
                  <span className="mt-1 flex items-center gap-1.5 text-[12px] text-ink-2">
                    <I size={12} className={w.who === 'agent' ? 'text-agent' : 'text-person'} aria-hidden="true" />
                    <span className="truncate">{w.text}</span>
                  </span>
                </span>
                <StatusPill status={r.status} />
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
