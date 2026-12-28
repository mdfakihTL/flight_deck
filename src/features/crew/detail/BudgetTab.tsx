import { Coins, Gauge, Save } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { NeedRole } from '../../../components/RoleHints';
import { MAX_DAILY_CEILING } from '../../../domain/budget';
import { compact, rupees } from '../../../domain/format';
import type { Agent } from '../../../domain/types';
import { useActions, useCan } from '../../../store/hooks';
import { Button } from '../../../ui/Button';
import { Card, CardHeader } from '../../../ui/Card';
import { Slider } from '../../../ui/Controls';
import { Sparkline } from '../../../ui/charts';
import { ProgressBar } from '../../../ui/Meters';
import { costTone, synthHistory } from '../crewHelpers';

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="text-[12.5px] font-semibold text-muted">{label}</div>
      <div className="mt-1 font-display text-[24px] font-extrabold leading-none text-ink tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-[12px] text-muted">{hint}</div>}
    </div>
  );
}

/** Money for one agent: its daily ceiling, per-job cap and what it has spent. */
export function BudgetTab({ agent }: { agent: Agent }) {
  const canEdit = useCan('budget.setAgent');
  const { setAgentCeiling } = useActions();
  const [ceiling, setCeiling] = useState(agent.budget.dailyCeiling);
  const [perJob, setPerJob] = useState(agent.budget.perJobCap);
  useEffect(() => {
    setCeiling(agent.budget.dailyCeiling);
    setPerJob(agent.budget.perJobCap);
  }, [agent.budget.dailyCeiling, agent.budget.perJobCap]);

  const history = useMemo(() => synthHistory(agent.id, agent.stats.costMonth), [agent.id, agent.stats.costMonth]);
  const ratio = agent.budget.dailyCeiling > 0 ? agent.stats.costToday / agent.budget.dailyCeiling : 0;
  const changed = ceiling !== agent.budget.dailyCeiling || perJob !== agent.budget.perJobCap;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Figure label="Spent today" value={rupees(agent.stats.costToday)} hint={`of ${rupees(agent.budget.dailyCeiling)} ceiling`} />
          <Figure label="This month" value={rupees(agent.stats.costMonth)} hint="charged to the requesting departments" />
          <Figure label="Tokens this month" value={compact(agent.stats.tokensMonth)} hint="about ₹175 per million" />
          <Figure label="Cap per job" value={rupees(agent.budget.perJobCap)} hint="over it, the job holds and asks" />
        </div>
        <Card>
          <CardHeader icon={<Gauge size={18} />} eyebrow="Today" title="Spend against the daily ceiling" subtitle="At the ceiling the agent rests until midnight. Its jobs wait where they are; nothing is lost. Urgent work still needs a person to raise the ceiling." />
          <ProgressBar value={ratio} color={costTone(ratio)} height={12} label="Spend today against the daily ceiling" />
          <div className="mt-2 flex justify-between text-[12.5px] text-muted">
            <span>{rupees(agent.stats.costToday)} spent</span>
            <span>{Math.round(ratio * 100)}% of {rupees(agent.budget.dailyCeiling)}</span>
          </div>
        </Card>
        <Card>
          <CardHeader icon={<Coins size={18} />} eyebrow="Last 14 days" title="Daily spend" subtitle="Lower at weekends: fewer requests arrive, but agents still work through the nights." />
          <Sparkline values={history} width={640} height={90} color="var(--accent)" label={`${agent.name} agent spend over the last 14 days`} />
          <div className="mt-2 flex justify-between text-[12px] text-muted">
            <span>14 days ago</span>
            <span>today</span>
          </div>
        </Card>
      </div>
      <Card className="self-start">
        <CardHeader eyebrow="Limits" title="Set this agent’s limits" subtitle="Company default: ₹1,000 per agent per day. Expected spend is far lower." />
        {canEdit ? (
          <div className="space-y-5">
            <Slider label="Daily ceiling" value={ceiling} min={0} max={MAX_DAILY_CEILING} step={50} onChange={setCeiling} format={(v) => rupees(v)} />
            <Slider label="Cap per job" value={perJob} min={0} max={500} step={10} onChange={setPerJob} format={(v) => rupees(v)} />
            {ceiling > 1000 && <p className="rounded-xl bg-[color-mix(in_srgb,var(--warn)_12%,var(--surface))] p-2.5 text-[12.5px] text-ink-2">Above the ₹1,000 company default: Finance will see it in the budget report.</p>}
            <Button variant="primary" icon={<Save size={15} />} disabled={!changed} onClick={() => setAgentCeiling(agent.id, ceiling, perJob)} className="w-full">
              Save limits
            </Button>
          </div>
        ) : (
          <NeedRole permission="budget.setAgent" why="Only the pipeline owner sets agent ceilings." />
        )}
      </Card>
    </div>
  );
}
