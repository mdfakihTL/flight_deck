import { motion } from 'framer-motion';
import { CircleDashed, Moon, Pause, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LaneBadge } from '../../components/badges';
import { trustRank } from '../../domain/crew';
import { rupees } from '../../domain/format';
import type { Agent } from '../../domain/types';
import { useStore } from '../../store/useStore';
import { AgentAvatar } from '../../ui/Avatar';
import { Badge } from '../../ui/Badge';
import { cn } from '../../ui/cn';
import { ProgressBar } from '../../ui/Meters';
import { activeCountFor, costTone, isRated, measuredPct, phaseInfo } from './crewHelpers';

const RANK_TONE: Record<string, string> = { Captain: 'var(--good)', Pilot: 'var(--l2)', Cadet: 'var(--warn)', Rookie: 'var(--faint)' };

function StatusLine({ agent, active }: { agent: Agent; active: number }) {
  if (agent.status === 'planned') {
    const p = phaseInfo(agent.phase);
    return (
      <Badge icon={<CircleDashed size={12} />}>
        Joins in {p.label} · {p.when}
      </Badge>
    );
  }
  if (agent.status === 'paused') return <Badge tone="warn" icon={<Pause size={12} />}>Paused</Badge>;
  if (agent.status === 'resting') return <Badge tone="warn" icon={<Moon size={12} />}>Resting till midnight</Badge>;
  if (agent.status !== 'live') return <Badge tone="accent">{agent.status}</Badge>;
  if (active > 0) return <Badge tone="good" icon={<Zap size={12} />}>Working on {active}</Badge>;
  return <Badge>Ready</Badge>;
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="font-display text-[17px] font-extrabold leading-none text-ink tabular-nums">{value}</div>
      <div className="mt-1 truncate text-[11.5px] text-muted">{label}</div>
    </div>
  );
}

/** A main agent as a character card: who it is, how trusted, how busy, how much it spends. */
export function AgentCard({ agent }: { agent: Agent }) {
  const active = useStore((s) => activeCountFor(s.sim, agent.id));
  const planned = agent.status === 'planned';
  const rank = trustRank(agent.trust);
  const rated = isRated(agent);
  const spendRatio = agent.budget.dailyCeiling > 0 ? agent.stats.costToday / agent.budget.dailyCeiling : 0;
  return (
    <motion.div layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
      <Link
        to={`/crew/agents/${agent.id}`}
        className={cn(
          'group relative flex h-full flex-col rounded-2xl border bg-surface p-4 shadow-card transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:shadow-pop',
          planned ? 'border-dashed border-line-2 opacity-75' : 'border-line hover:border-line-2',
        )}
      >
        <div className="flex items-start gap-3">
          <AgentAvatar agent={agent} size="lg" status={planned ? undefined : agent.status} working={active > 0} />
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-[17px] font-bold leading-tight text-ink">{agent.name}</div>
            {agent.pitchName && <div className="truncate text-[12px] text-faint">pitch: {agent.pitchName}</div>}
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <LaneBadge lane={agent.lane} />
              <Badge>P{agent.phase}</Badge>
            </div>
          </div>
        </div>
        <p className="mt-3 line-clamp-2 text-[13px] text-ink-2">{agent.mission}</p>
        {planned ? (
          <div className="mt-auto pt-3">
            <StatusLine agent={agent} active={active} />
          </div>
        ) : (
          <>
            <div className="mt-3">
              <div className="mb-1 flex items-center justify-between text-[12px]">
                <span className="font-semibold text-ink-2">
                  Trust · <span className="text-ink">{rated ? rank : 'Not rated yet'}</span>
                </span>
                <span className="font-mono text-muted">{rated ? `${agent.trust}/100` : '–'}</span>
              </div>
              <ProgressBar value={agent.trust / 100} color={RANK_TONE[rank]} height={6} label={rated ? `Trust ${agent.trust} of 100` : 'Trust not rated yet'} />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3">
              <Figure label="jobs done" value={agent.stats.jobsDone.toLocaleString('en-IN')} />
              <Figure label="readback right" value={measuredPct(agent.stats, 'readbackMatch')} />
              <Figure label="first pass" value={measuredPct(agent.stats, 'firstPass')} />
            </div>
            <div className="mt-3">
              <div className="mb-1 flex items-center justify-between text-[12px]">
                <span className="text-muted">Spend today</span>
                <span className="font-mono text-ink-2">
                  {rupees(agent.stats.costToday)} / {rupees(agent.budget.dailyCeiling)}
                </span>
              </div>
              <ProgressBar value={spendRatio} color={costTone(spendRatio)} height={5} label="Spend today against the daily ceiling" />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <StatusLine agent={agent} active={active} />
              <span className="text-[12px] font-semibold text-accent opacity-0 transition-opacity group-hover:opacity-100">Open card →</span>
            </div>
          </>
        )}
      </Link>
    </motion.div>
  );
}
