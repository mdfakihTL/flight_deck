import { ArrowRightLeft, BookOpen, Inbox, PenLine, ShieldAlert, Zap } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { trustRank } from '../../../domain/crew';
import { stepById } from '../../../domain/pipeline';
import type { Agent } from '../../../domain/types';
import { activeJobs } from '../../../store/selectors';
import { useStore } from '../../../store/useStore';
import { Card } from '../../../ui/Card';
import { CountUp, ProgressRing } from '../../../ui/Meters';
import { isRated, measuredPct } from '../crewHelpers';

function FieldCard({ icon, title, items, tone }: { icon: ReactNode; title: string; items: string[]; tone?: 'never' }) {
  return (
    <div className={tone === 'never' ? 'rounded-2xl border border-[color-mix(in_srgb,var(--bad)_35%,transparent)] bg-[color-mix(in_srgb,var(--bad)_5%,var(--surface))] p-4' : 'rounded-2xl border border-line bg-surface p-4'}>
      <div className="mb-2 flex items-center gap-2 text-[13px] font-bold text-ink">
        <span className={tone === 'never' ? 'text-bad-ink' : 'text-accent'}>{icon}</span>
        {title}
      </div>
      {items.length ? (
        <ul className="space-y-1 text-[13.5px] text-ink-2">
          {items.map((t) => (
            <li key={t} className="flex gap-2">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-faint" aria-hidden="true" />
              {t}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13px] text-muted">Nothing listed.</p>
      )}
    </div>
  );
}

function Jobs({ agentId }: { agentId: string }) {
  const jobs = useStore((s) => activeJobs(s.sim, agentId).map((r) => ({ id: r.id, key: r.key, title: r.title, step: r.stepId, left: r.workLeft, planned: r.workPlanned })));
  if (!jobs.length) return <p className="text-[13.5px] text-muted">No jobs right now. It picks up the next hand-off from Flight Control.</p>;
  return (
    <ul className="space-y-2">
      {jobs.map((j) => {
        const done = j.planned > 0 ? 1 - j.left / j.planned : 0;
        return (
          <li key={j.id}>
            <Link to={`/requests/${j.id}`} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2 hover:border-line-2 hover:bg-surface-2">
              <ProgressRing value={done} size={30} stroke={4} label={`${Math.round(done * 100)}% done`} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-semibold text-ink">
                  <span className="font-mono text-[12px]">{j.key}</span> · {j.title}
                </span>
                <span className="block text-[12px] text-muted">{stepById(j.step).label}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function OverviewTab({ agent }: { agent: Agent }) {
  const rank = trustRank(agent.trust);
  const rated = isRated(agent);
  const planned = agent.status === 'planned';
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="grid gap-3 sm:grid-cols-2">
        <FieldCard icon={<Zap size={15} />} title="Starts when" items={agent.starts} />
        <FieldCard icon={<BookOpen size={15} />} title="Reads" items={agent.reads} />
        <FieldCard icon={<PenLine size={15} />} title="Writes" items={agent.writes} />
        <FieldCard icon={<ArrowRightLeft size={15} />} title="Hands to" items={agent.handsTo} />
        <div className="sm:col-span-2">
          <FieldCard icon={<ShieldAlert size={15} />} title="Never" items={agent.never} tone="never" />
        </div>
      </div>
      <div className="space-y-4">
        <Card>
          <div className="flex items-center gap-4">
            <ProgressRing value={agent.trust / 100} size={76} stroke={8} color="var(--good)" label={rated ? `Trust ${agent.trust} of 100` : 'Trust not rated yet'}>
              <span className="font-display text-xl font-extrabold text-ink">{rated ? agent.trust : '–'}</span>
            </ProgressRing>
            <div>
              <div className="text-[12px] font-bold uppercase tracking-widest text-faint">Trust rank</div>
              <div className="font-display text-2xl font-extrabold text-ink">{planned ? 'Not started' : rated ? rank : 'Not rated yet'}</div>
              <p className="text-[12px] text-muted">Earned from evidence. It never lowers an approval level.</p>
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 text-[12.5px]">
            <div>
              <dt className="text-muted">Jobs done</dt>
              <dd className="font-display text-lg font-extrabold text-ink">
                <CountUp value={agent.stats.jobsDone} />
              </dd>
            </div>
            <div>
              <dt className="text-muted">Readback right</dt>
              <dd className="font-display text-lg font-extrabold text-ink">{measuredPct(agent.stats, 'readbackMatch')}</dd>
            </div>
            <div>
              <dt className="text-muted">Accepted first time</dt>
              <dd className="font-display text-lg font-extrabold text-ink">{measuredPct(agent.stats, 'firstPass')}</dd>
            </div>
            <div>
              <dt className="text-muted">Typical job</dt>
              <dd className="font-display text-lg font-extrabold text-ink">{agent.stats.avgMinutes ? `${agent.stats.avgMinutes} min` : '–'}</dd>
            </div>
          </dl>
        </Card>
        <Card>
          <div className="mb-3 flex items-center gap-2 font-display text-[16px] font-bold text-ink">
            <Inbox size={16} className="text-accent" /> Working on now
          </div>
          {planned ? <p className="text-[13.5px] text-muted">It joins in a later phase.</p> : <Jobs agentId={agent.id} />}
        </Card>
      </div>
    </div>
  );
}
