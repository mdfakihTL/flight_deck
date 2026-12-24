import { ArrowRight, CheckCircle2, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEMO_DATA } from '../../config/demoData';
import { ERAS, MIGRATION } from '../../domain/era';
import type { RequestItem } from '../../domain/types';
import { useStore } from '../../store/useStore';
import { Badge } from '../../ui/Badge';
import { Card, CardHeader } from '../../ui/Card';
import { cn } from '../../ui/cn';
import { inputClass } from '../../ui/Controls';

function findByKey(requests: RequestItem[], q: string): RequestItem | undefined {
  const k = q.trim().toUpperCase();
  if (!k) return undefined;
  return requests.find((r) => r.key.toUpperCase() === k || r.legacyKey?.toUpperCase() === k || r.jiraKeys.some((j) => j.toUpperCase() === k));
}

function KeyLookup() {
  const requests = useStore((s) => s.sim.requests);
  const era = useStore((s) => s.sim.era);
  const [q, setQ] = useState(DEMO_DATA ? 'TDRF-1042' : '');
  const hit = useMemo(() => findByKey(requests, q), [requests, q]);
  const examples = DEMO_DATA ? ['TDRF-1042', 'CRM-231', 'LMS-298', 'TDRF-1017'] : requests.slice(0, 3).flatMap((r) => [r.key, ...r.jiraKeys.slice(0, 1)]).slice(0, 4);
  return (
    <div className="rounded-2xl border border-line bg-surface-2 p-4">
      <div className="text-[13.5px] font-bold text-ink">Old keys still open the right case file</div>
      <p className="mt-0.5 text-[12.5px] text-muted">Type a TDRF or JIRA key. When TDRF and JIRA retire, the key keeps working.</p>
      <label className="relative mt-3 block">
        <span className="sr-only">TDRF or JIRA key</span>
        <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-faint" aria-hidden="true" />
        <input value={q} onChange={(e) => setQ(e.target.value)} className={cn(inputClass, 'pl-9 font-mono')} placeholder={DEMO_DATA ? 'TDRF-1042 or CRM-231' : 'REQ-1001 or a JIRA key'} />
      </label>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {examples.map((x) => (
          <button key={x} type="button" onClick={() => setQ(x)} className="rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-[11.5px] font-semibold text-ink-2 hover:border-accent">
            {x}
          </button>
        ))}
      </div>
      <div className="mt-3 min-h-16" aria-live="polite">
        {hit ? (
          <Link to={`/requests/${hit.id}`} className="group flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5 hover:border-accent">
            <CheckCircle2 size={18} className="shrink-0 text-good" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-semibold text-ink">
                <span className="font-mono">{q.trim().toUpperCase()}</span> → case file <span className="font-mono">{hit.key}</span>
              </span>
              <span className="block truncate text-[12.5px] text-muted">
                {hit.title}
                {hit.legacyKey ? ` · archived from ${hit.legacyKey}` : era === 'unified' || !DEMO_DATA ? '' : ' · the record lives in TDRF today; FlightDeck mirrors it'}
              </span>
            </span>
            <ArrowRight size={15} className="text-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        ) : (
          q.trim() && <p className="text-[12.5px] text-muted">No case file with that key{DEMO_DATA ? ' in this demo' : ''}.</p>
        )}
      </div>
    </div>
  );
}

/** The user's future vision: one app, reached in four steps with exit criteria (strangler pattern). */
export function Retirement() {
  const era = useStore((s) => s.sim.era);
  const currentIndex = MIGRATION.findIndex((m) => m.era === era);
  return (
    <Card>
      <CardHeader eyebrow="Retiring TDRF and JIRA" title="One app, without a big bang" subtitle="Each stage has to earn the next: FlightDeck takes over a job only when it already does it better, and people can always fall back." />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ol className="relative space-y-3">
          {MIGRATION.map((m, i) => {
            const e = ERAS.find((x) => x.id === m.era);
            const state = i < currentIndex ? 'done' : i === currentIndex ? 'now' : 'next';
            return (
              <li key={m.id} className={cn('relative rounded-2xl border p-3.5 pl-14', state === 'now' ? 'border-accent bg-accent-soft' : 'border-line bg-surface-2')}>
                <span className={cn('absolute top-3.5 left-3.5 flex h-8 w-8 items-center justify-center rounded-full font-mono text-[12px] font-bold', state === 'next' ? 'border-2 border-line-2 bg-surface text-ink-2' : 'bg-accent text-accent-ink')}>{i + 1}</span>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[15px] font-bold text-ink">{m.title}</span>
                  <Badge>{e ? `P${e.phase} · ${e.when}` : m.era}</Badge>
                  {state === 'now' && <Badge tone="accent">Now</Badge>}
                </div>
                <p className="mt-1 text-[13px] text-ink-2">{m.what}</p>
                <p className="mt-1 text-[12.5px] text-muted">
                  <span className="font-semibold text-ink-2">Move on when: </span>
                  {m.exitWhen}
                </p>
              </li>
            );
          })}
        </ol>
        <KeyLookup />
      </div>
    </Card>
  );
}
