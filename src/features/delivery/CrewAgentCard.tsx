import { Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { liveRequestPath } from '../../domain/delivery';
import { averageLine, connectedPill, jobsLine, readLine } from '../../domain/orchestrator';
import type { CrewMember } from '../../integrations/crewApi';
import { useExpert } from '../../store/hooks';
import { Card } from '../../ui/Card';
import { AgentInstructions, AgentTools } from './AgentTools';
import { PillBadge, Stamp } from './bits';

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-[12px] text-muted">{label}</dt>
    <dd className="text-[13px] break-words text-ink-2">{children}</dd>
  </div>
);

/** What it is at right now, with a link to the request. */
function Now({ a }: { a: CrewMember }) {
  if (a.now.length === 0) return <p className="text-[13.5px] text-muted">Free right now{a.queued > 0 ? `, ${a.queued} waiting for it` : ''}.</p>;
  return (
    <ul className="space-y-1">
      {a.now.map((n) => (
        <li key={n.request} className="flex items-start gap-2 text-[13.5px] text-ink-2">
          <Loader2 size={14} className="mt-0.5 shrink-0 animate-spin text-accent" aria-hidden="true" />
          <span className="min-w-0 break-words">{n.job} for <Link to={liveRequestPath(n.request)} className="font-semibold text-accent hover:underline">{n.title}</Link>, since <Stamp at={n.since} /></span>
        </li>
      ))}
      {a.queued > 0 && <li className="text-[12.5px] text-muted">{a.queued} more waiting for it.</li>}
    </ul>
  );
}

function LastRun({ a }: { a: CrewMember }) {
  if (!a.last) return <>None yet</>;
  const where = a.last.request ? <> on <Link to={liveRequestPath(a.last.request)} className="font-mono text-[12px] text-accent hover:underline">{a.last.request}</Link></> : null;
  return <><Stamp at={a.last.at} />{where}: {a.last.ok ? 'it went well' : <strong className="text-bad-ink">{a.last.error ?? 'it failed'}</strong>}</>;
}

function Details({ a }: { a: CrewMember }) {
  return (
    <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-2" data-testid="crew-details">
      <Fact label="This week">{jobsLine(a.week)}</Fact>
      <Fact label="A job takes, on average">{averageLine(a.averageMs)}</Fact>
      {a.read && <Fact label="Answers written again after a check">{a.rewrites}</Fact>}
      <Fact label="Last job"><LastRun a={a} /></Fact>
      {a.read && <div className="sm:col-span-2"><Fact label="What it had to read">{readLine(a.read)}</Fact></div>}
      {a.jobs.length > 0 && <div className="sm:col-span-2"><Fact label="Its jobs">{a.jobs.join(' · ')}</Fact></div>}
      <Fact label="Runs on">{a.model || 'Not known'}</Fact>
      <Fact label="Name in Open WebUI"><span className="font-mono text-[12px]">{a.id}</span></Fact>
    </dl>
  );
}

/** One agent: what it does, whether it is there, what it is at and how it has been doing. Simple view folds the numbers. */
export function CrewAgentCard({ a }: { a: CrewMember }) {
  const expert = useExpert();
  return (
    <Card className="min-w-0 space-y-3" data-testid="crew-agent" data-id={a.id}>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-[16px] font-bold text-ink">{a.name}</h3>
          <PillBadge pill={connectedPill(a.connected)} />
        </div>
        <p className="mt-0.5 text-[13px] break-words text-muted">{a.does}</p>
      </div>
      <Now a={a} />
      <p className="text-[13px] text-ink-2">Today: {jobsLine(a.today)}.{a.last && !a.last.ok ? <strong className="text-bad-ink"> Its last job failed.</strong> : null}</p>
      <AgentTools a={a} />
      <AgentInstructions a={a} />
      {expert ? <Details a={a} /> : <details><summary className="cursor-pointer text-[13px] font-semibold text-ink">This week, and what it read</summary><div className="mt-2"><Details a={a} /></div></details>}
    </Card>
  );
}
