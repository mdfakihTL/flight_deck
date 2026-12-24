import { ArrowUpRight, Bot, ListOrdered } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { isUnset, maySpend, POLICY_INFO, rupeesToTokens, usedRatio } from '../../domain/budget';
import { compact, rupees, rupeesShort } from '../../domain/format';
import type { Department, DeptBudget } from '../../domain/types';
import { StatusPill } from '../../components/badges';
import { NeedRole, TechReveal } from '../../components/RoleHints';
import { useCan, useNames } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { AgentAvatar } from '../../ui/Avatar';
import { AreaChart, BarList } from '../../ui/charts';
import { deptVar, laneVar } from '../../ui/colors';
import { CodeBlock, EmptyState } from '../../ui/Layout';
import { Drawer } from '../../ui/Modal';
import { agentSpendSplit, forecastEnd, type MonthContext, paceWords, spendSeries, topCharged } from './budgetMath';
import { DeptEditor, TopUpPanel } from './DeptEditor';
import { HealthBadge } from './HealthBadge';

function SpendByAgent({ budget }: { budget: DeptBudget }) {
  const requests = useStore((s) => s.sim.requests);
  const agents = useStore((s) => s.sim.agents);
  const names = useNames();
  const split = useMemo(() => agentSpendSplit(requests, agents, budget), [requests, agents, budget]);
  if (!split.length) return <EmptyState icon={<Bot size={20} />} title="No agent spend yet this month" />;
  return (
    <BarList
      format={(v) => rupees(v)}
      data={split.slice(0, 7).map((s) => {
        const a = agents.find((x) => x.id === s.agentId);
        return {
          id: s.agentId,
          label: (
            <span className="inline-flex items-center gap-2">
              {a && <AgentAvatar agent={a} size="xs" />}
              {names[s.agentId] ?? s.agentId}
            </span>
          ),
          value: s.value,
          color: a ? laneVar(a.lane) : 'var(--accent)',
        };
      })}
    />
  );
}

function TopRequests({ budget }: { budget: DeptBudget }) {
  const requests = useStore((s) => s.sim.requests);
  const top = useMemo(() => topCharged(requests, budget.dept, 5), [requests, budget.dept]);
  if (!top.length) return <p className="text-[13px] text-muted">No requests charged to this department yet. Its spend so far is platform work and earlier requests.</p>;
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
      {top.map((r) => (
        <li key={r.id}>
          <Link to={`/requests/${r.id}`} className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-surface-2">
            <span className="w-20 shrink-0 font-mono text-[12px] font-semibold text-muted">{r.key}</span>
            <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-ink">{r.title}</span>
            <span className="hidden sm:block">
              <StatusPill status={r.status} outcome={r.outcome} />
            </span>
            <span className="w-16 shrink-0 text-right font-mono text-[13px] text-ink tabular-nums">{rupees(r.cost)}</span>
            <ArrowUpRight size={14} className="shrink-0 text-muted" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function SubHead({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  return (
    <h3 className="mb-2 flex items-center gap-2 text-[12px] font-bold uppercase tracking-widest text-faint">
      {icon}
      {children}
    </h3>
  );
}

export interface DeptDrawerProps {
  dept: Department | null;
  ctx: MonthContext;
  onClose: () => void;
}

/** Everything about one department's AI money: the month's curve, who spent it, on what, and the controls. */
export function DeptDrawer({ dept, ctx, onClose }: DeptDrawerProps) {
  const budget = useStore((s) => (dept ? s.sim.budgets.find((b) => b.dept === dept.id) : undefined));
  const org = useStore((s) => s.sim.org);
  const canEdit = useCan('budget.setDept');
  const points = useMemo(() => (budget ? spendSeries(budget, ctx) : []), [budget, ctx]);
  const open = Boolean(dept && budget);
  const ratio = budget ? usedRatio(budget) : 0;
  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={680}
      title={dept ? `${dept.name} · AI budget` : ''}
      subtitle={dept && budget ? `${rupees(budget.spentMTD)}${isUnset(budget) ? '' : ` of ${rupees(budget.monthly)}`} used in ${ctx.monthLabel} · ${paceWords(budget, ctx)}` : undefined}
    >
      {dept && budget && (
        <div className="space-y-7">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <HealthBadge ratio={ratio} unset={isUnset(budget)} />
              <span className="text-[12.5px] text-muted">Forecast for the month: {rupees(forecastEnd(budget.spentMTD, ctx))}</span>
            </div>
            <div className="rounded-2xl border border-line bg-surface-2/60 p-3">
              <AreaChart
                label={`${dept.name}: spend so far this month, then a dashed forecast`}
                points={points}
                color={deptVar(dept.id)}
                reference={isUnset(budget) ? undefined : { value: budget.monthly, label: `Budget ${rupeesShort(budget.monthly)}` }}
                format={(v) => rupeesShort(v)}
                height={210}
              />
              <p className="mt-1 px-1 text-[12px] text-muted">Solid: spent so far (adds up day by day). Dashed: where it lands at today’s pace. Line: the month’s budget.</p>
            </div>
          </div>

          <section>
            <SubHead>Controls</SubHead>
            {canEdit ? (
              <DeptEditor key={`${dept.id}-${budget.monthly}-${budget.requestCap}`} dept={dept} budget={budget} ctx={ctx} />
            ) : (
              <NeedRole permission="budget.setDept" why={`Only Finance or the Head of Technology change ${dept.name}’s budget. Right now: ${rupees(budget.monthly)} a month, ${POLICY_INFO[budget.policy].label.toLowerCase()} at 100%.`} />
            )}
            <div className="mt-4">
              <TopUpPanel dept={dept} budget={budget} />
            </div>
          </section>

          <section>
            <SubHead icon={<Bot size={13} />}>Where the money went · by agent (estimated split)</SubHead>
            <SpendByAgent budget={budget} />
          </section>

          <section>
            <SubHead icon={<ListOrdered size={13} />}>Biggest requests charged to {dept.short}</SubHead>
            <TopRequests budget={budget} />
          </section>

          <TechReveal label="Show the rule the agents run">
            <CodeBlock
              title="cost-meter · before every agent job"
              code={[
                `dept: ${budget.dept}  policy_at_100: ${budget.policy}`,
                `spent_mtd: ₹${Math.round(budget.spentMTD)} ≈ ${compact(rupeesToTokens(budget.spentMTD, org.ratePerMTokens))} tokens at ₹${org.ratePerMTokens}/1M`,
                `monthly: ₹${budget.monthly}  request_cap: ₹${budget.requestCap}  agent_ceiling: ₹${org.agentDailyCeiling}/day`,
                `may_spend(normal): ${maySpend(budget, 'normal').allowed}  may_spend(urgent): ${maySpend(budget, 'urgent').allowed}`,
                'if !may_spend: HOLD with reason → resumes when topped up or on the 1st',
              ].join('\n')}
            />
          </TechReveal>
        </div>
      )}
    </Drawer>
  );
}
