import { ArrowRight, Hourglass, ShieldQuestion } from 'lucide-react';
import { isUnset, POLICY_INFO, usedRatio } from '../../domain/budget';
import { rupees } from '../../domain/format';
import type { Department, DeptBudget } from '../../domain/types';
import { Badge } from '../../ui/Badge';
import { deptVar } from '../../ui/colors';
import { Icon } from '../../ui/Icon';
import { FuelGauge } from '../../ui/Meters';
import { HealthBadge } from './HealthBadge';
import { type MonthContext, paceWords } from './budgetMath';

export interface DeptCardProps {
  dept: Department;
  budget: DeptBudget;
  ctx: MonthContext;
  ownPipeline: boolean;
  onOpen: () => void;
}

/** One department's tank: gauge, spend, pace in words, the 100% rule, and any top-up. */
export function DeptCard({ dept, budget, ctx, ownPipeline, onOpen }: DeptCardProps) {
  const ratio = usedRatio(budget);
  const color = deptVar(dept.id);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative flex w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface p-4 text-left shadow-card transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-line-2 hover:shadow-pop focus-visible:outline-2"
      aria-label={isUnset(budget) ? `${dept.name}: no AI budget set yet. Open details.` : `${dept.name}: ${Math.round(ratio * 100)}% of the month’s AI budget used. Open details.`}
    >
      <span className="absolute inset-x-0 top-0 h-0.75" style={{ background: color }} aria-hidden="true" />
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: color }}>
          <Icon name={dept.icon} size={19} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[17px] font-bold leading-tight text-ink">{dept.name}</span>
          <span className="mt-0.5 block text-[12px] leading-snug text-muted">{ownPipeline ? 'Runs its own agent pipeline' : 'Raises requests to Technology'}</span>
        </span>
        <HealthBadge ratio={ratio} unset={isUnset(budget)} />
      </div>

      <div className="mt-3 flex items-center gap-3">
        {!isUnset(budget) && <FuelGauge used={ratio} size={112} label="left" />}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div>
            <div className="text-[12px] font-semibold text-muted">Spent this month</div>
            <div className="font-display text-[20px] font-extrabold leading-tight text-ink tabular-nums">{rupees(budget.spentMTD)}</div>
            <div className="text-[12.5px] text-ink-2">{isUnset(budget) ? 'no monthly budget yet' : `of ${rupees(budget.monthly)} a month`}</div>
          </div>
          <div className="flex items-start gap-1.5 text-[12.5px] leading-snug text-ink-2">
            <Hourglass size={13} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
            <span>{paceWords(budget, ctx)}</span>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
        <Badge icon={<ShieldQuestion size={12} />} title={POLICY_INFO[budget.policy].plain}>
          At 100%: {POLICY_INFO[budget.policy].label.toLowerCase()}
        </Badge>
        <Badge>{budget.requestCap > 0 ? `Cap ${rupees(budget.requestCap)} / request` : 'No cap per request yet'}</Badge>
        {budget.topUp?.status === 'pending' && <Badge tone="warn">Top-up asked: {rupees(budget.topUp.amount)}</Badge>}
        {budget.topUp?.status === 'approved' && <Badge tone="good">Top-up approved</Badge>}
        <ArrowRight size={15} className="ml-auto text-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </div>
    </button>
  );
}
