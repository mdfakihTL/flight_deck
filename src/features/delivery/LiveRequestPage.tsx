import { ArrowLeft, Loader2, RefreshCw, SearchX, Send } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { SimpleFold } from '../../components/SimpleFold';
import { DELIVERY_PATH } from '../../domain/delivery';
import type { LiveDoc, LiveRequest } from '../../integrations/deliveryApi';
import { useExpert } from '../../store/hooks';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card, CardHeader } from '../../ui/Card';
import { EmptyState, PageHeader } from '../../ui/Layout';
import { ActivityList } from './ActivityList';
import { AgentRuns } from './AgentRuns';
import { JiraLinkOut, Stamp } from './bits';
import { ChecksPanel } from './ChecksPanel';
import { CodePlaceCard } from './CodePlaceCard';
import { DocReader, Documents } from './Documents';
import { Lifecycle } from './Lifecycle';
import { NowPanel } from './NowPanel';
import { DecisionList } from './QuestionForms';
import { CommentBox, RequestActions } from './RequestActions';
import { Stories } from './Stories';
import { useLiveRequest, type RequestHandle } from './useDelivery';

const BackLink = () => (
  <Link to={DELIVERY_PATH} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink"><ArrowLeft size={14} /> All live requests</Link>
);

/** The page's heading until the request itself is here. */
const NoRequestYet = ({ id }: { id: string }) => <PageHeader eyebrow="Live request" icon={<Send size={14} />} title={id} />;

/** Who asked, when, and where the same request is in Jira. */
function Facts({ r }: { r: LiveRequest }) {
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-muted" data-testid="live-facts">
      <span className="font-mono text-[12.5px]">{r.id}</span>
      <span>· asked by {r.askedBy}{r.origin === 'jira' ? ' in Jira' : ''} <Stamp at={r.createdAt} /></span>
      {r.jira && <span className="inline-flex items-center gap-1.5">· <JiraLinkOut jira={r.jira} /></span>}
      {r.jiraWaiting && <Badge>Jira is catching up</Badge>}
    </p>
  );
}

function StoriesCard({ r, handle }: { r: LiveRequest; handle: RequestHandle }) {
  if (r.stories.length === 0) return null;
  return (
    <Card data-testid="live-stories">
      <CardHeader title="Stories" subtitle={r.jira ? 'Move one here or in Jira: both stay the same.' : 'The work, split into pieces that can each be tested.'} />
      <Stories r={r} sending={handle.sending} send={handle.send} />
    </Card>
  );
}

/** Everything else on record: the words it came with, the design decisions, and each agent job with what it knew. */
function Record({ r }: { r: LiveRequest }) {
  return (
    <SimpleFold title="The full record" summary="What was asked, every design decision, and what the agents read before each job.">
      <div className="space-y-4">
        <Card>
          <CardHeader title="What was asked" />
          <p className="max-h-80 overflow-y-auto text-[13.5px] break-words whitespace-pre-wrap text-ink-2" data-testid="live-source">{r.source}</p>
        </Card>
        {r.design.decisions.length > 0 && (
          <Card>
            <CardHeader title="Design decisions" subtitle={r.design.confirmed ? 'Confirmed by a person.' : 'Not confirmed yet.'} />
            <DecisionList decisions={r.design.decisions} />
          </Card>
        )}
        <Card>
          <CardHeader title="What the agents read" subtitle="Every job: what Flight Control looked up for it first, and what the agent then looked up by itself." />
          <AgentRuns runs={r.runs} />
        </Card>
        {r.jiraItems.length > 0 && (
          <Card data-testid="live-jira-items">
            <CardHeader title="In Jira" />
            <ul className="divide-y divide-line">
              {r.jiraItems.map((i) => (
                <li key={i.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-[13px]">
                  <JiraLinkOut jira={i} />
                  <span className="min-w-0 flex-1 break-words text-ink-2">{i.summary ?? i.role}</span>
                  <Badge>{i.gone ? 'Deleted in Jira' : i.status ?? 'New'}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </SimpleFold>
  );
}

/** A page of its own for every request: going from one to another never carries over what was typed or shown. */
export function LiveRequestPage() {
  const { id = '' } = useParams();
  return <OneRequest key={id} id={id} />;
}

const nameOf = (d: LiveDoc): string => `${d.kind}-${d.version}`;

interface ColumnsProps {
  r: LiveRequest;
  handle: RequestHandle;
  onRead: (d: LiveDoc) => void;
  wasRead: (d: LiveDoc) => boolean;
}

/** What to do now and the work on the left, what happened on the right; under each other on a phone. */
function Columns({ r, handle, onRead, wasRead }: ColumnsProps) {
  const expert = useExpert();
  const { sending, send } = handle;
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,1fr)]">
      <div className="min-w-0 space-y-4">
        <NowPanel r={r} sending={sending} send={send} onRead={onRead} wasRead={wasRead} />
        <CodePlaceCard r={r} sending={sending} send={send} />
        <StoriesCard r={r} handle={handle} />
        <ChecksPanel r={r} handle={handle} />
        <Card data-testid="live-documents">
          <CardHeader title="Documents" className="mb-1" />
          <Documents docs={r.documents} onRead={onRead} />
        </Card>
        {!expert && <Record r={r} />}
      </div>
      <Card className="min-w-0 self-start" data-testid="live-activity">
        <CardHeader title="Activity" subtitle="Every step by a person, an agent or Jira." className="mb-2" />
        <CommentBox r={r} sending={sending} send={send} />
        <ActivityList lines={r.activity} />
      </Card>
    </div>
  );
}

/** One request, start to finish: its lifecycle, what it waits for, its documents and stories, and everything that happened. */
function OneRequest({ id }: { id: string }) {
  const expert = useExpert();
  const handle = useLiveRequest(id);
  const [reading, setReading] = useState<LiveDoc | null>(null);
  const [opened, setOpened] = useState<readonly string[]>([]);
  const read = (d: LiveDoc): void => {
    setReading(d);
    setOpened((all) => [...all, nameOf(d)]);
  };
  const { load, sending, send, reload } = handle;

  if (load.status === 'loading') {
    return <><BackLink /><NoRequestYet id={id} /><p className="flex items-center gap-2 text-[14px] text-muted" role="status"><Loader2 size={16} className="animate-spin" /> Opening {id}…</p></>;
  }
  if (load.status === 'failed') {
    return (
      <>
        <BackLink />
        <NoRequestYet id={id} />
        <EmptyState icon={<SearchX size={22} />} title="This request could not be opened" body={<span data-testid="live-failed">{load.reason}</span>} action={<Button variant="primary" icon={<RefreshCw size={15} />} onClick={reload}>Try again</Button>} />
      </>
    );
  }
  const r = load.data;
  return (
    <div data-testid="live-request">
      <BackLink />
      <PageHeader eyebrow="Live request" icon={<Send size={14} />} title={r.title} actions={<RequestActions r={r} sending={sending} send={send} />}>
        <Facts r={r} />
      </PageHeader>
      {load.stale && <p className="mb-4 text-[13px] font-semibold text-warn-ink" role="status">The server did not answer just now. This is what it said last; the page keeps trying.</p>}
      <div className="space-y-4">
        <Lifecycle steps={r.lifecycle} />
        <Columns r={r} handle={handle} onRead={read} wasRead={(d) => opened.includes(nameOf(d))} />
        {expert && <Record r={r} />}
      </div>
      <DocReader id={r.id} doc={reading} onClose={() => setReading(null)} />
    </div>
  );
}
