import { Link2, Loader2, Plus, RefreshCw, Search, Send, TowerControl } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSuperAdmin } from '../../auth/useAuth';
import { DELIVERY_CREW_PATH, DELIVERY_NEW_PATH, groupRequests, matches } from '../../domain/delivery';
import { JIRA_LINK_PATH } from '../../domain/screens';
import type { LiveListing, RequestCard } from '../../integrations/deliveryApi';
import { useExpert } from '../../store/hooks';
import { Button, LinkButton } from '../../ui/Button';
import { Card, CardHeader } from '../../ui/Card';
import { inputClass } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { EmptyState, PageHeader } from '../../ui/Layout';
import { ActivityList } from './ActivityList';
import { RequestRow } from './RequestRow';
import { useListing } from './useDelivery';

/** With more than this many, a search box is worth its space. */
const SEARCH_FROM = 6;

const NewButton = () => <LinkButton to={DELIVERY_NEW_PATH} variant="primary" icon={<Plus size={15} />} data-testid="live-new">New request</LinkButton>;

function Group({ title, list, accent, testId }: { title: string; list: readonly RequestCard[]; accent?: string; testId: string }) {
  if (list.length === 0) return null;
  return (
    <Card padded={false} className="p-3" data-testid={testId} {...(accent ? { accent } : {})}>
      <h2 className="px-3 pt-2 font-display text-[16.5px] font-bold text-ink">{title} <span className="text-[13px] font-semibold text-muted">{list.length}</span></h2>
      <ul className="mt-1 divide-y divide-line">{list.map((r) => <RequestRow key={r.id} r={r} />)}</ul>
    </Card>
  );
}

function Board({ data }: { data: LiveListing }) {
  const [query, setQuery] = useState('');
  const found = useMemo(() => data.requests.filter((r) => matches(r, query)), [data.requests, query]);
  const groups = useMemo(() => groupRequests(found), [found]);
  if (data.requests.length === 0) {
    return (
      <EmptyState
        icon={<Send size={20} />}
        title={data.can.seeAll ? 'No live requests yet' : 'You haven’t asked for anything yet'}
        body="Say what you need in your own words. POA reads it, asks what is missing and writes the BRD; people approve each step."
        action={data.can.raise ? <NewButton /> : undefined}
      />
    );
  }
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,1fr)]">
      <div className="min-w-0 space-y-4">
        {data.requests.length > SEARCH_FROM && (
          <label className="relative block">
            <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input className={cn(inputClass, 'pl-9')} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find by name, person, REQ or Jira key" aria-label="Find a request" data-testid="live-search" />
          </label>
        )}
        {found.length === 0 && <p className="text-[14px] text-muted">Nothing matches “{query}”.</p>}
        <Group title="Your turn" list={groups.yours} accent="var(--warn)" testId="live-yours" />
        <Group title="Moving" list={groups.moving} testId="live-moving" />
        <Group title="Finished" list={groups.over} testId="live-over" />
      </div>
      <Card className="min-w-0 self-start">
        <CardHeader title="Activity" subtitle={data.can.seeAll ? 'What people and agents did, on every request.' : 'What people and agents did on your requests.'} className="mb-1" />
        <ActivityList lines={data.activity} withTitle />
      </Card>
    </div>
  );
}

/** Every live request: what needs you, what is moving and what is finished, with everything that happened next to it. */
export function LiveRequestsPage() {
  const expert = useExpert();
  const superAdmin = useSuperAdmin();
  const { load, reload } = useListing();
  const data = load.status === 'ready' ? load.data : null;
  return (
    <div data-testid="live-requests">
      <PageHeader
        eyebrow="Live requests"
        icon={<Send size={14} />}
        title="From an ask to finished work"
        lede={
          expert
            ? 'POA writes the BRD and the stories, the Architecture agent the design, the Testing agent the tests, the AWS DevOps agent the release plan and the Coding agent code for a story. People approve at each step, here or in Jira, under the same rules.'
            : 'Say what you need. Agents write it up, people approve it, and the team builds it.'
        }
        actions={
          <>
            {data?.can.seeAll && <LinkButton to={DELIVERY_CREW_PATH} variant="ghost" icon={<TowerControl size={15} />} data-testid="live-orchestrator">Orchestrator</LinkButton>}
            {superAdmin && <LinkButton to={JIRA_LINK_PATH} variant="ghost" icon={<Link2 size={15} />}>Jira link</LinkButton>}
            {expert && <Button variant="ghost" icon={<RefreshCw size={15} />} onClick={reload}>Refresh</Button>}
            {data?.can.raise && <NewButton />}
          </>
        }
      />
      {data && !data.agentsConnected && (
        <Card className="mb-4" data-testid="live-no-agents"><p className="text-[13.5px] text-ink-2">The agents are not connected on FlightDeck’s server, so new requests can’t be raised. The super admin sets the Open WebUI key there.</p></Card>
      )}
      {load.status === 'ready' && load.stale && <p className="mb-4 text-[13px] font-semibold text-warn-ink" role="status">The server did not answer just now. This is what it said last; the page keeps trying.</p>}
      {load.status === 'loading' && <p className="flex items-center gap-2 text-[14px] text-muted" role="status"><Loader2 size={16} className="animate-spin" /> Loading the live requests…</p>}
      {load.status === 'failed' && <EmptyState icon={<Send size={20} />} title="The live requests could not load" body={<span data-testid="live-failed">{load.reason}</span>} action={<Button variant="primary" icon={<RefreshCw size={15} />} onClick={reload}>Try again</Button>} />}
      {data && <Board data={data} />}
    </div>
  );
}
