import { ArrowRight, Quote } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEMO_DATA } from '../../config/demoData';
import { TechReveal } from '../../components/RoleHints';
import { TEAM_CONFLICTS, type ConflictArea, type Severity } from '../../domain/teamAgents';
import { useCanOpen } from '../../store/hooks';
import { Badge } from '../../ui/Badge';
import { Card } from '../../ui/Card';
import { Segmented } from '../../ui/Controls';
import { SeverityBadge } from './StatusBadge';

type AreaFilter = ConflictArea | 'all';
type SevFilter = Severity | 'all';

const AREAS: ConflictArea[] = ['Orchestration', 'Security & privacy', 'Standards & quality', 'Memory', 'Interfaces', 'Maturity & cost'];
const ORDER: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

/** Conflicts between the team's builds and the design, each with FlightDeck's recommended answer. */
export function ConflictList() {
  const canOpen = useCanOpen();
  const [area, setArea] = useState<AreaFilter>('all');
  const [sev, setSev] = useState<SevFilter>('all');
  const list = useMemo(
    () => TEAM_CONFLICTS.filter((c) => (area === 'all' || c.area === area) && (sev === 'all' || c.severity === sev)).sort((a, b) => ORDER[a.severity] - ORDER[b.severity]),
    [area, sev],
  );
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Segmented<SevFilter>
          size="sm"
          label="Severity"
          value={sev}
          onChange={setSev}
          options={[
            { value: 'all', label: `All ${TEAM_CONFLICTS.length}` },
            { value: 'high', label: 'High' },
            { value: 'medium', label: 'Medium' },
            { value: 'low', label: 'Low' },
          ]}
        />
        <div className="max-w-full overflow-x-auto">
          <Segmented<AreaFilter> size="sm" label="Area" value={area} onChange={setArea} options={[{ value: 'all', label: 'All areas' }, ...AREAS.map((a) => ({ value: a as AreaFilter, label: a }))]} />
        </div>
      </div>
      <ul className="grid gap-3 xl:grid-cols-2">
        {list.map((c) => (
          <li key={c.id}>
            <Card className="h-full">
              <div className="flex flex-wrap items-center gap-1.5">
                <SeverityBadge severity={c.severity} />
                <Badge>{c.area}</Badge>
                {c.builds.map((b) => (
                  <Badge key={b} tone="accent">
                    {b}
                  </Badge>
                ))}
              </div>
              <h3 className="mt-2 font-display text-[17px] font-bold leading-snug text-ink">{c.title}</h3>
              <p className="mt-1 text-[13.5px] text-ink-2">{c.conflict}</p>
              <p className="mt-1.5 text-[13px] text-muted">
                <b className="text-ink-2">Why it matters:</b> {c.why}
              </p>
              <div className="mt-3 rounded-xl border border-[color-mix(in_srgb,var(--accent)_35%,transparent)] bg-accent-soft px-3 py-2.5">
                <div className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-ink-2">FlightDeck’s answer</div>
                <p className="mt-0.5 text-[13.5px] text-ink">{c.fix}</p>
                {c.to && (DEMO_DATA || !c.to.startsWith('/requests/')) && canOpen(c.to) && (
                  <Link to={c.to} className="mt-1.5 inline-flex items-center gap-1 text-[12.5px] font-semibold text-accent hover:underline">
                    {DEMO_DATA ? 'See it in the demo' : 'See it in FlightDeck'} <ArrowRight size={13} />
                  </Link>
                )}
              </div>
              <TechReveal className="mt-2" label="Show the quotes">
                <ul className="space-y-1.5">
                  {c.sources.map((s) => (
                    <li key={s.quote} className="flex gap-2 text-[12.5px] text-ink-2">
                      <Quote size={13} className="mt-0.5 shrink-0 text-faint" aria-hidden="true" />
                      <span>
                        <b className="text-ink">{s.doc}:</b> “{s.quote}”
                      </span>
                    </li>
                  ))}
                </ul>
              </TechReveal>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
