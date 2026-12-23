import { ArrowLeft, Loader2, RefreshCw, TowerControl } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { SimpleFold } from '../../components/SimpleFold';
import { DELIVERY_PATH } from '../../domain/delivery';
import { byTeam, runningLine } from '../../domain/orchestrator';
import { loadCrew, type Crew, type CrewMember } from '../../integrations/crewApi';
import { useExpert } from '../../store/hooks';
import { Button } from '../../ui/Button';
import { Card, CardHeader } from '../../ui/Card';
import { EmptyState, PageHeader } from '../../ui/Layout';
import { ProgressBar } from '../../ui/Meters';
import { CrewAgentCard } from './CrewAgentCard';
import { CrewProjects } from './CrewProjects';
import { MemoryExplained } from './MemoryExplained';
import { useLooking } from './useDelivery';
import { WatchList } from './WatchList';

const LOOK_MS = 10_000;
const every = (): number => LOOK_MS;

const BigNumber = ({ label, children }: { label: string; children: ReactNode }) => (
  <div><dt className="text-[12.5px] text-muted">{label}</dt><dd className="font-display text-[20px] font-bold text-ink tabular-nums">{children}</dd></div>
);

/** Flight Control itself: how much is running, what waits, and how much of today's limit is used. */
function FlightControl({ crew }: { crew: Crew }) {
  const expert = useExpert();
  const o = crew.orchestrator;
  const l = o.limits;
  return (
    <Card accent="var(--fc)" data-testid="crew-control">
      <CardHeader icon={<TowerControl size={18} />} title={o.name} subtitle={o.what} />
      <p className="mb-3 text-[14px] font-semibold text-ink" data-testid="crew-running">{runningLine(o)}</p>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <BigNumber label="Running now">{o.running}</BigNumber>
        <BigNumber label="Waiting">{o.waiting}</BigNumber>
        <BigNumber label="Places">{o.places}</BigNumber>
        <BigNumber label="Jobs today">{l.jobsToday} <span className="text-[13px] font-semibold text-muted">of {l.jobsADay}</span></BigNumber>
      </dl>
      <ProgressBar className="mt-3" value={l.jobsADay > 0 ? Math.min(1, l.jobsToday / l.jobsADay) : 0} height={5} label={`${l.jobsToday} of ${l.jobsADay} jobs used today`} />
      {expert && (
        <p className="mt-3 text-[12.5px] text-muted" data-testid="crew-limits">
          At most {l.perRequest} jobs a day for one request and {l.perPerson} for one person. A job that fails is tried {l.tries} times. The Testing agent sends code back by itself {l.sendsBack} times, then a person decides. {crew.repository ? <>Repository for existing projects: <span className="font-mono break-words">{crew.repository}</span>.</> : 'No repository is set for existing projects.'}
        </p>
      )}
    </Card>
  );
}

function Agents({ list, title, testId }: { list: readonly CrewMember[]; title: string; testId: string }) {
  if (list.length === 0) return null;
  return (
    <section data-testid={testId}>
      <h2 className="mb-3 font-display text-[18px] font-bold text-ink">{title}</h2>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{list.map((a) => <CrewAgentCard key={a.id} a={a} />)}</div>
    </section>
  );
}

function Board({ crew }: { crew: Crew }) {
  return (
    <div className="space-y-5">
      <FlightControl crew={crew} />
      <WatchList watch={crew.watch} />
      <Agents list={byTeam(crew, 'delivery')} title="The agents on live requests" testId="crew-delivery" />
      <CrewProjects crew={crew} />
      <SimpleFold title="The Radar’s agents" summary="They look for new business. They do not work on live requests.">
        <Agents list={byTeam(crew, 'radar')} title="The Radar’s agents" testId="crew-radar" />
      </SimpleFold>
      <MemoryExplained />
    </div>
  );
}

/** What the orchestrator sees: every agent, what it is doing and what needs a person. For seats that follow every request. */
export function OrchestratorPage() {
  const expert = useExpert();
  const { load, reload } = useLooking(loadCrew, every);
  return (
    <div data-testid="orchestrator">
      <Link to={DELIVERY_PATH} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink"><ArrowLeft size={14} /> All live requests</Link>
      <PageHeader
        eyebrow="Live requests"
        icon={<TowerControl size={14} />}
        title="Orchestrator"
        lede={expert ? 'Flight Control decides whose turn it is on every live request. This is what it sees, looked up again every ten seconds.' : 'Who is at work, and what needs a person.'}
        actions={expert ? <Button variant="ghost" icon={<RefreshCw size={15} />} onClick={reload}>Refresh</Button> : undefined}
      />
      {load.status === 'loading' && <p className="flex items-center gap-2 text-[14px] text-muted" role="status"><Loader2 size={16} className="animate-spin" /> Asking Flight Control…</p>}
      {load.status === 'failed' && <EmptyState icon={<TowerControl size={20} />} title="Flight Control did not answer" body={<span data-testid="crew-failed">{load.reason}</span>} action={<Button variant="primary" icon={<RefreshCw size={15} />} onClick={reload}>Try again</Button>} />}
      {load.status === 'ready' && load.stale && <p className="mb-4 text-[13px] font-semibold text-warn-ink" role="status">The server did not answer just now. This is what it said last; the page keeps trying.</p>}
      {load.status === 'ready' && <Board crew={load.data} />}
    </div>
  );
}
