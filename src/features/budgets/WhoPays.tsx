import { motion } from 'framer-motion';
import { Bell, Building2, Flame, Receipt, Server, Zap } from 'lucide-react';
import { isUnset, usedRatio } from '../../domain/budget';
import { rupees } from '../../domain/format';
import { useStore } from '../../store/useStore';
import { Card } from '../../ui/Card';
import { ProgressBar } from '../../ui/Meters';
import { HealthBadge, healthColor } from './HealthBadge';

const RULES = [
  { icon: Receipt, title: 'The asker pays', body: 'A request’s agent cost is charged to the department that raised it, so every department sees what its asks cost.' },
  { icon: Server, title: 'Platform work has its own line', body: 'Graph indexing, nightly scans and Flight Control are charged to the Technology platform line, not to any department.' },
  { icon: Bell, title: 'Alerts at 50%, 80% and 100%', body: 'The department head hears at 50%; Finance too at 80%; at 100% the department’s own rule applies.' },
  { icon: Flame, title: 'Urgent work never stops', body: 'Even with an empty tank, urgent requests continue, inside each agent’s daily ceiling.' },
  { icon: Zap, title: 'Every agent has a hard ceiling', body: 'No agent spends more than its daily ceiling (₹1,000 by default). At the ceiling it rests until midnight.' },
  { icon: Building2, title: 'Caps per request', body: 'A request that costs more than its department’s cap holds and asks, instead of quietly burning fuel.' },
];

/** The money rules in plain words (a gap the designs left open), plus the platform line. */
export function WhoPays() {
  const org = useStore((s) => s.sim.org);
  const line = { monthly: org.platformMonthly, spentMTD: org.platformSpentMTD };
  const unset = isUnset(line);
  const ratio = unset ? 0 : usedRatio(line);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card>
        <h3 className="font-display text-[17px] font-bold text-ink">Who pays, and what happens at 100%</h3>
        <p className="mt-0.5 text-[13.5px] text-muted">The designs said what agents cost, not who pays or what happens when money runs out. These are FlightDeck’s rules; the Cost Meter applies them before every job.</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {RULES.map((r, i) => (
            <motion.li key={r.title} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.05 }} className="flex gap-3 rounded-xl border border-line bg-surface-2/70 p-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <r.icon size={16} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-[13.5px] font-bold text-ink">{r.title}</span>
                <span className="block text-[12.5px] leading-snug text-muted">{r.body}</span>
              </span>
            </motion.li>
          ))}
        </ul>
      </Card>
      <Card accent="var(--platform)">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[12px] font-bold uppercase tracking-widest text-muted">Platform line</div>
            <div className="font-display text-[17px] font-bold text-ink">Technology · shared floor</div>
          </div>
          <HealthBadge ratio={ratio} unset={unset} />
        </div>
        <div className="mt-3 font-display text-[26px] font-extrabold text-ink tabular-nums">{rupees(org.platformSpentMTD)}</div>
        <div className="text-[13px] text-ink-2">{unset ? 'this month, no budget set yet' : `of ${rupees(org.platformMonthly)} this month`}</div>
        <ProgressBar className="mt-3" value={ratio} color={healthColor(ratio)} label="Platform line used" />
        <ul className="mt-4 space-y-1.5 text-[12.5px] text-ink-2">
          <li>• AWS for the floor: workers, queues, Step Functions, database</li>
          <li>• Re-indexing the project graph on every merge and nightly</li>
          <li>• Nightly schema and document scans</li>
          <li>• Load-test runners and the rollback image archive</li>
        </ul>
      </Card>
    </div>
  );
}
