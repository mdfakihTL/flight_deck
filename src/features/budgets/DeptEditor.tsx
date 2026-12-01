import { Check, HandCoins, Save, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useState } from 'react';
import { personaById } from '../../data/people';
import { POLICY_INFO } from '../../domain/budget';
import { rupees } from '../../domain/format';
import type { BudgetPolicy, Department, DeptBudget } from '../../domain/types';
import { NeedRole } from '../../components/RoleHints';
import { useActions, useCan, usePersona } from '../../store/hooks';
import { PersonAvatar } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { cn } from '../../ui/cn';
import { Field, inputClass, Segmented, Slider } from '../../ui/Controls';
import { TimeAgo } from '../../ui/Layout';
import { type MonthContext, paceWords } from './budgetMath';

const POLICIES: BudgetPolicy[] = ['pause_non_urgent', 'ask_head', 'soft_limit'];

function toNumber(text: string): number {
  return Number(text.replace(/[^\d]/g, ''));
}

/** Finance / Head of Tech: set the month's budget, the 100% rule and the per-request cap. */
export function DeptEditor({ dept, budget, ctx }: { dept: Department; budget: DeptBudget; ctx: MonthContext }) {
  const { setDeptBudget, setBudgetPolicy, setRequestCap } = useActions();
  const [monthly, setMonthly] = useState(budget.monthly);
  const [cap, setCap] = useState(String(budget.requestCap));
  const max = Math.max(5000, Math.ceil((budget.monthly * 3) / 1000) * 1000);
  const changed = monthly !== budget.monthly;
  const capValue = toNumber(cap);
  return (
    <div className="space-y-5">
      <div>
        <Slider label={`Monthly AI budget for ${dept.name}`} value={monthly} min={0} max={max} step={500} format={(v) => rupees(v)} onChange={setMonthly} />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor={`budget-${dept.id}`}>
            Exact monthly budget in rupees
          </label>
          <span className="inline-block w-32">
            <input id={`budget-${dept.id}`} inputMode="numeric" className={cn(inputClass, 'h-9 font-mono')} value={String(monthly)} onChange={(e) => setMonthly(Math.min(1_000_000, toNumber(e.target.value) || 0))} />
          </span>
          <Button size="sm" variant="primary" icon={<Save size={14} />} disabled={!changed} onClick={() => setDeptBudget(dept.id, monthly)}>
            Save budget
          </Button>
          {changed && <span className="text-[12.5px] text-ink-2">With {rupees(monthly)}: {paceWords({ monthly, spentMTD: budget.spentMTD }, ctx).replace('At this pace it', 'it')}</span>}
        </div>
      </div>

      <div>
        <div className="mb-1.5 text-[13px] font-semibold text-ink-2">When the tank is empty (100%)</div>
        <Segmented<BudgetPolicy>
          label="What happens at 100%"
          value={budget.policy}
          onChange={(p) => setBudgetPolicy(dept.id, p)}
          options={POLICIES.map((p) => ({ value: p, label: POLICY_INFO[p].label, title: POLICY_INFO[p].plain }))}
          size="sm"
          className="flex-wrap"
        />
        <p className="mt-1.5 text-[12.5px] text-muted">{POLICY_INFO[budget.policy].plain} Urgent work always continues within each agent’s daily ceiling.</p>
      </div>

      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (capValue >= 50) setRequestCap(dept.id, capValue);
        }}
      >
        <div className="w-40">
          <Field label="Cap per request" hint="Over it, a request holds and asks.">
            <input inputMode="numeric" className={cn(inputClass, 'h-9 font-mono')} value={cap} onChange={(e) => setCap(e.target.value)} aria-label="Cap per request in rupees" />
          </Field>
        </div>
        <Button size="sm" type="submit" icon={<Check size={14} />} disabled={capValue < 50 || capValue === budget.requestCap}>
          Save cap
        </Button>
      </form>
    </div>
  );
}

/** A pending top-up (Finance answers it) or a way for others to ask for one. */
export function TopUpPanel({ dept, budget }: { dept: Department; budget: DeptBudget }) {
  const { decideTopUp, requestTopUp } = useActions();
  const canDecide = useCan('budget.setDept');
  const persona = usePersona();
  const [amount, setAmount] = useState(String(Math.max(500, Math.round(budget.monthly * 0.25 / 100) * 100)));
  const t = budget.topUp;

  if (t?.status === 'pending') {
    const who = personaById(t.by);
    return (
      <div className="rounded-2xl border border-[color-mix(in_srgb,var(--warn)_50%,transparent)] bg-[color-mix(in_srgb,var(--warn)_9%,var(--surface))] p-4">
        <div className="flex items-start gap-3">
          <PersonAvatar id={t.by} size="md" />
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold text-ink-2">
              {who?.name ?? t.by} asked for more fuel · <TimeAgo at={t.at} />
            </div>
            <div className="font-display text-[22px] font-extrabold text-ink">+{rupees(t.amount)} for {dept.name}</div>
            <div className="text-[12.5px] text-muted">New month total would be {rupees(budget.monthly + t.amount)}.</div>
          </div>
        </div>
        {canDecide ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="good" icon={<ThumbsUp size={15} />} onClick={() => decideTopUp(dept.id, true)}>
              Approve top-up
            </Button>
            <Button variant="secondary" icon={<ThumbsDown size={15} />} onClick={() => decideTopUp(dept.id, false)}>
              Refuse
            </Button>
          </div>
        ) : (
          <NeedRole className="mt-3" permission="budget.setDept" why="Finance or the Head of Technology answers top-ups." />
        )}
      </div>
    );
  }

  if (canDecide) {
    return t ? (
      <p className="text-[13px] text-muted">
        Last top-up {t.status === 'approved' ? 'approved' : 'refused'}: {rupees(t.amount)}.
      </p>
    ) : null;
  }

  const value = toNumber(amount);
  return (
    <form
      className="rounded-2xl border border-line bg-surface-2 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (value > 0) requestTopUp(dept.id, value);
      }}
    >
      <div className="mb-2 flex items-center gap-2 text-[13.5px] font-semibold text-ink">
        <HandCoins size={16} className="text-muted" /> Running low? Ask Finance for a top-up
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`topup-${dept.id}`}>
          Top-up amount in rupees
        </label>
        <span className="inline-block w-32">
          <input id={`topup-${dept.id}`} inputMode="numeric" className={cn(inputClass, 'h-9 font-mono')} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </span>
        <Button size="sm" type="submit" variant="primary" disabled={value <= 0}>
          Ask for {value > 0 ? rupees(value) : 'a top-up'}
        </Button>
      </div>
      <p className="mt-2 text-[12px] text-muted">
        {persona.name.split(' ')[0]}, Finance gets a one-tap card. {t ? `Last top-up was ${t.status}.` : ''}
      </p>
    </form>
  );
}
