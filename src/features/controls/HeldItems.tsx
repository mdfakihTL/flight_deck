import { ArrowUpRight, PauseCircle, PowerOff } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { StatusPill } from '../../components/badges';
import { useStore } from '../../store/useStore';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/Layout';
import { heldItems } from './controlsData';

/** Items where agents are switched off for that item, or the work is on hold. */
export function HeldItems() {
  const requests = useStore((s) => s.sim.requests);
  const items = useMemo(() => heldItems(requests), [requests]);
  if (!items.length) {
    return <EmptyState icon={<PauseCircle size={20} />} title="Nothing is held" body="Every open item has its agents on. Use the switch on a request (or /pipeline off) to stop agents for just that item." />;
  }
  return (
    <Card padded={false}>
      <ul className="divide-y divide-line">
        {items.map(({ request: r, why, kind }) => (
          <li key={r.id}>
            <Link to={`/requests/${r.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3 transition-colors hover:bg-surface-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-3 text-ink-2" title={kind === 'switch' ? 'Agents off for this item' : 'On hold'}>
                {kind === 'switch' ? <PowerOff size={15} aria-hidden="true" /> : <PauseCircle size={15} aria-hidden="true" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[12.5px] font-semibold text-muted">{r.key}</span>
                  <span className="truncate text-[14px] font-semibold text-ink">{r.title}</span>
                </span>
                <span className="block text-[12.5px] text-ink-2">{why}</span>
              </span>
              <StatusPill status={r.status} />
              <ArrowUpRight size={15} className="text-muted" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
