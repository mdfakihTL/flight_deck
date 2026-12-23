import { Send } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { DELIVERY_PATH, groupRequests, type Groups } from '../../domain/delivery';
import { Card } from '../../ui/Card';
import { RequestRow } from './RequestRow';
import { useListing } from './useDelivery';

const SHOWN = 3;

/** The live requests for Home. Empty until the server answers, and when it can't be reached: Home works without it. */
export function useLiveHome(): Pick<Groups, 'yours' | 'moving'> {
  const { load } = useListing();
  const requests = load.status === 'ready' ? load.data.requests : null;
  return useMemo(() => groupRequests(requests ?? []), [requests]);
}

/** On Home: live requests that need this person first, then what is moving. */
export function LiveHomeCard({ yours, moving }: Pick<Groups, 'yours' | 'moving'>) {
  const list = [...yours, ...moving].slice(0, SHOWN);
  if (list.length === 0) return null;
  return (
    <Card data-testid="live-home" {...(yours.length ? { accent: 'var(--warn)' } : {})}>
      <div className="mb-1 flex items-center gap-2">
        <Send size={16} className="text-accent" aria-hidden="true" />
        <h3 className="font-display text-[16.5px] font-bold text-ink">{yours.length ? `${yours.length} live ${yours.length === 1 ? 'request needs' : 'requests need'} you` : 'Live requests'}</h3>
        <Link to={DELIVERY_PATH} className="ml-auto text-[13px] font-semibold text-accent hover:underline">All live requests</Link>
      </div>
      <ul className="divide-y divide-line">{list.map((r) => <RequestRow key={r.id} r={r} />)}</ul>
    </Card>
  );
}

export function LiveHome() {
  return <LiveHomeCard {...useLiveHome()} />;
}
