import { Radar, ShieldCheck, Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import { DEMO_DATA } from '../../config/demoData';
import { DEPARTMENTS } from '../../data/org';
import { RECIPE } from '../../domain/pipeline';
import { Card, CardHeader } from '../../ui/Card';
import { Heatmap } from '../../ui/charts';
import { cn } from '../../ui/cn';
import { DISCOVERY_GUARDRAILS, DISCOVERY_ROWS, MOCHI_POINTS } from './roadmapData';

/** Work Discovery: where people lose time, by department and recipe step (demo, team level only). */
export function DiscoveryHeatmap() {
  const rows = DISCOVERY_ROWS.map((r) => DEPARTMENTS.find((d) => d.id === r.dept)?.name ?? r.dept);
  const cols = RECIPE.map((r) => r.label);
  const values = DISCOVERY_ROWS.map((r) => r.hours);
  const top = useMemo(
    () =>
      DISCOVERY_ROWS.flatMap((r, ri) => r.hours.map((h, ci) => ({ dept: rows[ri], step: cols[ci], h })))
        .sort((a, b) => b.h - a.h)
        .slice(0, 3),
    [rows, cols],
  );
  return (
    <div className={cn('grid gap-4', DEMO_DATA && 'xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]')}>
      {DEMO_DATA && <Card>
        <CardHeader icon={<Radar size={18} />} eyebrow="After the backlog clears (31 Mar)" title="Work Discovery: where time is lost" subtitle="Hours lost a month, by department and recipe step. Demo figures; the agent proposes and people decide." />
        <Heatmap rows={rows} cols={cols} values={values} color="var(--accent)" format={(v) => `${v} h`} label="Hours lost a month by department and recipe step" />
        <div className="mt-4">
          <div className="mb-1.5 text-[12px] font-bold tracking-[0.08em] text-muted uppercase">This month’s top 3 → pre-filled requests</div>
          <ol className="space-y-1.5">
            {top.map((t, i) => (
              <li key={`${t.dept}-${t.step}`} className="flex items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2 text-[13px]">
                <span className="font-mono text-[12px] font-bold text-muted">{i + 1}</span>
                <span className="min-w-0 flex-1 text-ink-2">
                  <span className="font-semibold text-ink">{t.dept}</span> · {t.step.toLowerCase()} work
                </span>
                <span className="font-mono text-ink">{t.h} h/month</span>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-[12px] text-muted">Each becomes a pre-filled TDRF request with a named business owner, who confirms or drops it.</p>
        </div>
      </Card>}
      <div className={DEMO_DATA ? 'space-y-4' : 'grid gap-4 lg:grid-cols-2'}>
        <Card>
          <CardHeader icon={<ShieldCheck size={18} />} eyebrow="Guardrails" title="Finds work, never watches people" />
          <ul className="space-y-1.5 text-[13px] text-ink-2">
            {DISCOVERY_GUARDRAILS.map((g) => (
              <li key={g} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-good" aria-hidden="true" />
                {g}
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader icon={<Sparkles size={18} />} eyebrow="Front door" title="Mochi hands work to FlightDeck" />
          <ul className="space-y-2.5">
            {MOCHI_POINTS.map((m) => (
              <li key={m.title}>
                <div className="text-[13.5px] font-bold text-ink">{m.title}</div>
                <div className="text-[12.5px] text-muted">{m.body}</div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
