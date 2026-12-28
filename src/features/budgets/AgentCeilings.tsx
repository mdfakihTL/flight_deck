import { BedDouble, Pencil, Save, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { healthOf, MAX_DAILY_CEILING } from '../../domain/budget';
import { rupees } from '../../domain/format';
import type { Agent } from '../../domain/types';
import { LaneBadge } from '../../components/badges';
import { NeedRole } from '../../components/RoleHints';
import { useActions, useCan } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { AgentAvatar } from '../../ui/Avatar';
import { Button, IconButton } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { cn } from '../../ui/cn';
import { inputClass } from '../../ui/Controls';
import { ProgressBar } from '../../ui/Meters';
import { HEALTH } from './HealthBadge';

const TODAY_WORDS: Record<ReturnType<typeof healthOf>, string> = {
  ok: 'Quiet day',
  watch: 'Busy day',
  warn: 'Near its ceiling',
  over: 'Resting till midnight',
};

function TodayCell({ agent }: { agent: Agent }) {
  const ceiling = agent.budget.dailyCeiling;
  const ratio = ceiling > 0 ? agent.stats.costToday / ceiling : 1;
  const h = HEALTH[healthOf(agent.status === 'resting' ? 1 : ratio)];
  const I = h.icon;
  return (
    <div className="min-w-42.5">
      <div className="mb-1 flex items-center justify-between gap-2 text-[12.5px]">
        <span className="font-mono text-ink tabular-nums">
          {rupees(agent.stats.costToday)} <span className="text-muted">/ {rupees(ceiling)}</span>
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-ink-2">
          <I size={12} style={{ color: h.color }} aria-hidden="true" />
          {TODAY_WORDS[healthOf(agent.status === 'resting' ? 1 : ratio)]}
        </span>
      </div>
      <ProgressBar value={ratio} color={h.color} height={7} label={`${agent.name}: share of today’s ceiling used`} />
    </div>
  );
}

function EditRow({ agent, onDone }: { agent: Agent; onDone: () => void }) {
  const { setAgentCeiling } = useActions();
  const [daily, setDaily] = useState(String(agent.budget.dailyCeiling));
  const [perJob, setPerJob] = useState(String(agent.budget.perJobCap));
  const d = Number(daily);
  const j = Number(perJob);
  const valid = Number.isFinite(d) && Number.isFinite(j) && d >= 0 && j >= 0 && d <= MAX_DAILY_CEILING && j <= d;
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        setAgentCeiling(agent.id, d, j);
        onDone();
      }}
    >
      <label className="flex items-center gap-1.5 text-[12px] font-semibold text-ink-2">
        Per day ₹
        <span className="inline-block w-24">
          <input inputMode="numeric" className={cn(inputClass, 'h-8 font-mono')} value={daily} onChange={(e) => setDaily(e.target.value.replace(/[^\d]/g, ''))} aria-label={`${agent.name} daily ceiling`} />
        </span>
      </label>
      <label className="flex items-center gap-1.5 text-[12px] font-semibold text-ink-2">
        Per job ₹
        <span className="inline-block w-20">
          <input inputMode="numeric" className={cn(inputClass, 'h-8 font-mono')} value={perJob} onChange={(e) => setPerJob(e.target.value.replace(/[^\d]/g, ''))} aria-label={`${agent.name} per-job cap`} />
        </span>
      </label>
      <Button size="sm" type="submit" variant="primary" icon={<Save size={13} />} disabled={!valid}>
        Save
      </Button>
      <IconButton size="sm" label="Cancel" onClick={onDone}>
        <X size={14} />
      </IconButton>
      {!valid && <span className="text-[12px] font-semibold text-warn-ink">Per job must fit inside the day (max {rupees(MAX_DAILY_CEILING)}).</span>}
    </form>
  );
}

/** Every live agent's daily ceiling: the hard stop that makes "never more than ₹1,000 a day" true. */
export function AgentCeilings() {
  const agents = useStore((s) => s.sim.agents);
  const canEdit = useCan('budget.setAgent');
  const [editing, setEditing] = useState<string | null>(null);
  const live = useMemo(() => agents.filter((a) => a.status !== 'planned' && a.status !== 'retired' && a.status !== 'draft'), [agents]);
  const resting = live.filter((a) => a.status === 'resting').length;
  return (
    <Card padded={false}>
      <div className="flex flex-wrap items-start gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[17px] font-bold text-ink">Agent ceilings</h3>
          <p className="mt-0.5 max-w-[70ch] text-[13.5px] text-muted">
            At its ceiling an agent rests until midnight. Its jobs wait where they are; nothing is lost. {resting > 0 ? `${resting} agent${resting > 1 ? 's are' : ' is'} resting now.` : 'No agent is resting now.'}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-muted">
          <BedDouble size={14} aria-hidden="true" /> resets at midnight IST
        </span>
      </div>
      {!canEdit && <NeedRole className="mx-5 mt-4" permission="budget.setAgent" why="Only the pipeline owner changes agent ceilings." />}
      <div className="relative overflow-x-auto p-2">
        <table className="w-full min-w-190 border-separate border-spacing-0 text-left">
          <thead>
            <tr className="text-[12px] font-semibold text-muted">
              <th className="px-3 py-2">Agent</th>
              <th className="px-3 py-2">Today</th>
              <th className="px-3 py-2">Per job</th>
              <th className="px-3 py-2">This month</th>
              <th className="px-3 py-2 text-right">{canEdit ? 'Change' : ''}</th>
            </tr>
          </thead>
          <tbody>
            {live.map((a) => (
              <tr key={a.id} className="align-middle transition-colors hover:bg-surface-2">
                <td className="border-t border-line px-3 py-2.5">
                  <Link to={`/crew/agents/${a.id}`} className="flex items-center gap-2.5">
                    <AgentAvatar agent={a} size="sm" status={a.status} />
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-bold text-ink">{a.name}</span>
                      <span className="block">
                        <LaneBadge lane={a.lane} />
                      </span>
                    </span>
                  </Link>
                </td>
                <td className="border-t border-line px-3 py-2.5">
                  {editing === a.id ? <EditRow agent={a} onDone={() => setEditing(null)} /> : <TodayCell agent={a} />}
                </td>
                <td className="border-t border-line px-3 py-2.5 font-mono text-[13px] text-ink tabular-nums">{rupees(a.budget.perJobCap)}</td>
                <td className="border-t border-line px-3 py-2.5 font-mono text-[13px] text-ink tabular-nums">{rupees(a.stats.costMonth)}</td>
                <td className="border-t border-line px-3 py-2.5 text-right">
                  {canEdit && editing !== a.id && (
                    <Button size="sm" variant="ghost" icon={<Pencil size={13} />} onClick={() => setEditing(a.id)} aria-label={`Change ${a.name} ceilings`}>
                      Edit
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
