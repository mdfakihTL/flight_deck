import { Bot, Check, Crown, Fuel, KeyRound, Wallet, X } from 'lucide-react';
import { useMemo } from 'react';
import { DEMO_DATA } from '../../../config/demoData';
import { DEPARTMENTS } from '../../../data/org';
import { isUnset, usedRatio } from '../../../domain/budget';
import { isOpen } from '../../../domain/engine/commandApprovals';
import { eraInfo } from '../../../domain/era';
import { rupeesShort } from '../../../domain/format';
import { ROLES } from '../../../domain/roles';
import { useActions, useCan } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { Button } from '../../../ui/Button';
import { cn } from '../../../ui/cn';
import { FuelGauge, ProgressBar } from '../../../ui/Meters';
import { LevelBadge } from '../../../components/badges';
import { MiniStat, Panel } from './shared';

/** Head of Technology: owner keys, the company cap and the crew. */
export function HeadOfTechPanel() {
  const commands = useStore((s) => s.sim.commandRequests);
  const budgets = useStore((s) => s.sim.budgets);
  const org = useStore((s) => s.sim.org);
  const era = useStore((s) => s.sim.era);
  const agents = useStore((s) => s.sim.agents);
  const l4 = commands.filter((c) => isOpen(c) && c.level === 4);
  const spent = budgets.reduce((s, b) => s + b.spentMTD, 0) + org.platformSpentMTD;
  const live = useMemo(() => agents.filter((a) => a.status !== 'planned' && a.status !== 'retired').length, [agents]);
  return (
    <div className="grid gap-4 2xl:grid-cols-2">
      <Panel icon={<KeyRound size={18} />} eyebrow="L4 · owner keys" title="Actions that need the owner" subtitle="Two keys: yours and Cloud & Infra’s (and Security’s when personal data is involved)." to="/approvals" toLabel="Keys">
        {l4.length === 0 ? (
          <p className="text-[13px] text-muted">No L4 actions waiting.</p>
        ) : (
          <ul className="space-y-2">
            {l4.map((c) => (
              <li key={c.id} className="rounded-xl border border-line bg-surface-2 p-3">
                <div className="flex items-center gap-2">
                  <LevelBadge level={4} />
                  <span className="text-[13.5px] font-semibold text-ink">{c.detail}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5 text-[12px]">
                  {c.needs.map((g) => {
                    const turned = c.approvals.some((a) => g.includes(a.role));
                    return (
                      <span key={g.join('-')} className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-ink-2">
                        <KeyRound size={11} aria-hidden="true" /> {g.map((r) => ROLES[r].short).join(' or ')} · {turned ? 'turned' : 'waiting'}
                      </span>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel icon={<Crown size={18} />} eyebrow="Company" title="AI spend and the crew" subtitle="One cap for the company; Flight Control never lets an agent pass ₹1,000 a day." to="/budgets" toLabel="Budgets">
        <div className="flex items-baseline justify-between text-[13px]">
          <span className="font-semibold text-ink-2">Spent this month</span>
          <span className="font-mono text-ink">
            {rupeesShort(spent)} {org.monthlyCap > 0 ? `of ${rupeesShort(org.monthlyCap)}` : '· no cap set yet'}
          </span>
        </div>
        <ProgressBar className="mt-1.5" value={spent / Math.max(1, org.monthlyCap)} color="var(--good)" label="Company AI spend against the cap" />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <MiniStat label="Agents live" value={<span className="inline-flex items-center gap-1.5"><Bot size={16} aria-hidden="true" />{live}</span>} hint={`target ≈${eraInfo(era).agentsTarget} in this phase`} />
          <MiniStat label="Per agent per day" value="≤ ₹1,000" hint="hard ceiling" />
        </div>
      </Panel>
    </div>
  );
}

/** Finance: fuel per department and top-ups waiting. */
export function FinancePanel() {
  const budgets = useStore((s) => s.sim.budgets);
  const canSet = useCan('budget.setDept');
  const { decideTopUp } = useActions();
  const pending = budgets.filter((b) => b.topUp?.status === 'pending');
  return (
    <div className="grid gap-4 2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Panel icon={<Fuel size={18} />} eyebrow="Fuel" title="AI budget left, by department" subtitle="Each request is charged to the department that raised it." to="/budgets" toLabel="Budgets">
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {DEPARTMENTS.map((d) => {
            const b = budgets.find((x) => x.dept === d.id);
            if (!b) return null;
            return (
              <li key={d.id} className="flex flex-col items-center rounded-xl border border-line bg-surface-2 px-2 py-2.5 text-center">
                {!isUnset(b) && <FuelGauge used={usedRatio(b)} size={92} />}
                <div className={cn('text-[12.5px] font-bold text-ink', !isUnset(b) && '-mt-1')}>{d.short}</div>
                <div className="text-[11.5px] text-muted">{isUnset(b) ? 'No budget set yet' : `${rupeesShort(b.spentMTD)} / ${rupeesShort(b.monthly)}`}</div>
              </li>
            );
          })}
        </ul>
      </Panel>
      <Panel icon={<Wallet size={18} />} eyebrow="Top-ups" title="Asking for more fuel" subtitle={DEMO_DATA ? 'Admission season pushes Admissions near its limit.' : 'A department asks here when its AI budget runs low.'} to="/budgets" toLabel="Budgets">
        {pending.length === 0 ? (
          <p className="text-[13px] text-muted">No top-ups waiting.</p>
        ) : (
          <ul className="space-y-2">
            {pending.map((b) => (
              <li key={b.dept} className="rounded-xl border border-line bg-surface-2 p-3">
                <div className="text-[13.5px] font-semibold text-ink">
                  {DEPARTMENTS.find((d) => d.id === b.dept)?.name}: +{rupeesShort(b.topUp?.amount ?? 0)}
                </div>
                <div className="text-[12px] text-muted">{isUnset(b) ? 'No budget set yet' : `${Math.round(usedRatio(b) * 100)}% of this month’s budget used`}</div>
                {canSet && (
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" variant="good" icon={<Check size={14} />} onClick={() => decideTopUp(b.dept, true)}>
                      Approve
                    </Button>
                    <Button size="sm" variant="ghost" icon={<X size={14} />} onClick={() => decideTopUp(b.dept, false)}>
                      Refuse
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
