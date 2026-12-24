import { motion } from 'framer-motion';
import { AlertTriangle, CalendarClock, CheckCircle2, Coins, Gauge, Pencil, Receipt, Save, Sparkles, X } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { totalMonthly, totalSpent } from '../../domain/budget';
import { rupees, rupeesShort } from '../../domain/format';
import { useActions, useCan } from '../../store/hooks';
import { liveAgents } from '../../store/selectors';
import { useStore } from '../../store/useStore';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { cn } from '../../ui/cn';
import { inputClass } from '../../ui/Controls';
import { Tip } from '../../ui/Layout';
import { CountUp, ProgressBar } from '../../ui/Meters';
import { averageCost, dailyRate, EXPECTED_PER_REQUEST, forecastEnd, monthContext, PLAN } from './budgetMath';
import { healthColor } from './HealthBadge';

function Tile({ icon, label, children, foot, className }: { icon: ReactNode; label: string; children: ReactNode; foot?: ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0 rounded-2xl border border-line bg-surface-2/70 p-3.5', className)}>
      <div className="flex items-center gap-1.5 text-[12px] font-semibold text-muted">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1 font-display text-[24px] font-extrabold leading-none tracking-[-0.01em] text-ink">{children}</div>
      {foot && <div className="mt-1.5 text-[12px] leading-snug text-ink-2">{foot}</div>}
    </div>
  );
}

function CapEditor({ cap, floor, onDone }: { cap: number; floor: number; onDone: () => void }) {
  const { setOrgCap } = useActions();
  const [draft, setDraft] = useState(String(cap));
  const value = Number(draft.replace(/[^\d]/g, ''));
  const valid = Number.isFinite(value) && value > 0;
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        setOrgCap(value);
        onDone();
      }}
    >
      <label className="sr-only" htmlFor="org-cap">
        Company AI cap per month in rupees
      </label>
      <span className="inline-block w-36">
        <input id="org-cap" inputMode="numeric" className={cn(inputClass, 'h-9 font-mono')} value={draft} onChange={(e) => setDraft(e.target.value)} />
      </span>
      <Button size="sm" variant="primary" type="submit" disabled={!valid} icon={<Save size={14} />}>
        Save cap
      </Button>
      <Button size="sm" variant="ghost" onClick={onDone} icon={<X size={14} />}>
        Cancel
      </Button>
      {valid && value < floor && <span className="text-[12px] font-semibold text-warn-ink">Below the departments’ budgets plus the platform line ({rupees(floor)}).</span>}
    </form>
  );
}

/** The company's tank: cap, spend, forecast, the agreed cost line and value for money. */
export function CompanyStrip() {
  const budgets = useStore((s) => s.sim.budgets);
  const org = useStore((s) => s.sim.org);
  const now = useStore((s) => s.sim.now);
  const era = useStore((s) => s.sim.era);
  const requests = useStore((s) => s.sim.requests);
  const agents = useStore((s) => s.sim.agents);
  const canCap = useCan('budget.setOrg');
  const [editing, setEditing] = useState(false);

  const ctx = monthContext(now);
  const spent = totalSpent(budgets, org);
  const forecast = forecastEnd(spent, ctx);
  const perDay = dailyRate(spent, ctx);
  const plan = PLAN[era];
  const avgCost = useMemo(() => averageCost(requests), [requests]);
  const ceilings = useMemo(() => liveAgents({ agents } as Parameters<typeof liveAgents>[0]).reduce((s, a) => s + a.budget.dailyCeiling, 0), [agents]);
  const allocated = totalMonthly(budgets) + org.platformMonthly;
  const noCap = org.monthlyCap <= 0;
  const used = noCap ? (spent > 0 ? 1 : 0) : spent / org.monthlyCap;
  const over = forecast > org.monthlyCap;

  return (
    <Card className="mb-8 overflow-hidden" padded={false}>
      <div className="relative border-b border-line px-5 py-4">
        <div className="pointer-events-none absolute inset-0 fd-grid opacity-60" aria-hidden="true" />
        <div className="relative flex flex-wrap items-end gap-x-6 gap-y-3">
          <div className="min-w-55 flex-1">
            <div className="text-[12px] font-bold uppercase tracking-widest text-muted">Company AI tank · {ctx.monthLabel} {ctx.year}</div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <span className="font-display text-[34px] font-extrabold leading-none tracking-[-0.02em] text-ink">
                <CountUp value={spent} format={(n) => rupees(n)} />
              </span>
              <span className="text-[15px] font-semibold text-muted">{noCap ? 'spent · no company cap set yet' : `spent of ${rupees(org.monthlyCap)} cap`}</span>
            </div>
          </div>
          <div className="w-full max-w-115 flex-1">
            <ProgressBar value={org.monthlyCap > 0 ? used : 0} color={healthColor(used)} height={12} label="Share of the company cap used" />
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-ink-2">
              <span>
                Departments {rupeesShort(totalMonthly(budgets))} + platform {rupeesShort(org.platformMonthly)} = {rupeesShort(allocated)} allocated
              </span>
              {canCap && !editing && (
                <Button size="sm" variant="ghost" icon={<Pencil size={13} />} onClick={() => setEditing(true)}>
                  Change cap
                </Button>
              )}
            </div>
            {editing && (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-2">
                <CapEditor cap={org.monthlyCap} floor={allocated} onDone={() => setEditing(false)} />
              </motion.div>
            )}
          </div>
        </div>
      </div>
      <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile icon={<CalendarClock size={14} />} label="Forecast for the month" foot={
          <span className="inline-flex items-center gap-1.5">
            {over ? <AlertTriangle size={13} className="text-serious" /> : <CheckCircle2 size={13} className="text-good" />}
            {noCap ? 'Set a cap to compare against' : over ? `Over the cap by ${rupees(forecast - org.monthlyCap)} at this pace` : 'Inside the cap at this pace'}
          </span>
        }>
          <CountUp value={forecast} format={(n) => rupees(n)} />
        </Tile>
        <Tile icon={<Gauge size={14} />} label="Average per day this month" foot={
          <Tip text="From the Blueprint (3 Dec, 7 agents). An estimate until the Auditor validates the baseline.">
            <span className="cursor-help">
              Plan*: {rupees(plan.expectedPerDay)} a day for all agents · ceiling {rupees(ceilings)} ({rupees(org.agentDailyCeiling)} per agent)
            </span>
          </Tip>
        }>
          <CountUp value={perDay} format={(n) => rupees(n)} />
        </Tile>
        <Tile icon={<Receipt size={14} />} label="AI cost per request" foot={<>Expected about {rupees(EXPECTED_PER_REQUEST)}* across the 7 agents</>}>
          <CountUp value={avgCost} format={(n) => rupees(n)} />
        </Tile>
        <Tile icon={<Sparkles size={14} />} label={`Value for money · plan*`} foot={<>{plan.title}: {rupeesShort(plan.valuePerMonth)} of time back vs {rupeesShort(plan.costPerMonth)} agent cost a month</>}>
          <span className="inline-flex items-baseline gap-1">
            {plan.roi.toFixed(1)}×<span className="text-[13px] font-semibold text-muted">return</span>
          </span>
        </Tile>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line bg-surface-2/60 px-5 py-2.5 text-[12.5px] text-ink-2">
        <Coins size={14} className="text-muted" aria-hidden="true" />
        <span>
          <b className="text-ink">The line for the room:</b> expected {rupees(PLAN.pilot.expectedPerDay)}* a day for the seven Phase 1 agents; the system can never spend more than {rupees(org.agentDailyCeiling)} per agent per day.
        </span>
        <span className="ml-auto text-faint">* estimates until validated · value = staff hours × ₹450 (Finance’s rate card)</span>
      </div>
    </Card>
  );
}
