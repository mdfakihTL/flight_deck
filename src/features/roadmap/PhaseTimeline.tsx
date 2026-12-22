import { motion } from 'framer-motion';
import { Archive, History, MapPin } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DEMO_DATA } from '../../config/demoData';
import { ERAS, MODES } from '../../domain/era';
import type { Agent, Era, EraInfo } from '../../domain/types';
import { useActions } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { AgentAvatar } from '../../ui/Avatar';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { cn } from '../../ui/cn';
import { Modal } from '../../ui/Modal';

function AgentChips({ agents, more }: { agents: Agent[]; more: number }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-1.5">
      {agents.map((a) => (
        <li key={a.id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface py-0.5 pr-2.5 pl-0.5 text-[12px] font-semibold text-ink-2">
          <AgentAvatar agent={a} size="xs" />
          {a.name}
        </li>
      ))}
      {more > 0 && <li className="inline-flex items-center rounded-full border border-dashed border-line-2 px-2.5 py-0.5 text-[12px] font-semibold text-muted">+≈{more} more</li>}
    </ul>
  );
}

function PhaseCard({ e, current, agents, more, onJump, i }: { e: EraInfo; current: boolean; agents: Agent[]; more: number; onJump: (era: Era) => void; i: number }) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: i * 0.08 }}
      className={cn('relative flex flex-col rounded-2xl border bg-surface p-4 shadow-card', current ? 'border-accent ring-2 ring-[color-mix(in_srgb,var(--accent)_30%,transparent)]' : 'border-line')}
    >
      <div className="flex items-center gap-2.5">
        <span className={cn('flex h-10 w-10 items-center justify-center rounded-full border-2 font-mono text-[13px] font-bold text-ink', current ? 'border-accent bg-accent-soft' : 'border-line-2 bg-surface-2')}>P{e.phase}</span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-bold text-ink">{e.label.split('· ')[1]}</div>
          <div className="text-[12px] text-muted">{e.when}</div>
        </div>
        {current && (
          <Badge tone="accent" icon={<MapPin size={12} />}>
            You are here
          </Badge>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Badge>{MODES[e.mode].label}</Badge>
        <Badge tone="neutral">≈{e.agentsTarget} agents</Badge>
      </div>
      <p className="mt-2 text-[13px] text-ink-2">{e.summary}</p>
      <p className="mt-1 text-[12px] text-muted">Records: {MODES[e.mode].recordOwner}</p>
      {e.phase < 4 ? (
        <>
          <div className="mt-3 text-[11.5px] font-bold tracking-[0.08em] text-faint uppercase">{e.phase === 1 ? 'The crew' : 'Joining'}</div>
          <AgentChips agents={agents} more={more} />
        </>
      ) : (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-surface-2 px-3 py-2 text-[12.5px] text-ink-2">
          <Archive size={15} className="mt-0.5 shrink-0" aria-hidden="true" /> No new agents: the whole crew works natively, and TDRF and JIRA become read-only archives.
        </div>
      )}
      {DEMO_DATA && (
        <div className="mt-auto pt-4">
          <Button size="sm" variant={current ? 'secondary' : 'primary'} disabled={current} icon={<History size={14} />} onClick={() => onJump(e.id)} className="w-full">
            {current ? 'Showing this phase' : 'Jump here'}
          </Button>
        </div>
      )}
    </motion.li>
  );
}

/** The four phases, the crew joining in each, and the time machine. */
export function PhaseTimeline() {
  const era = useStore((s) => s.sim.era);
  const agents = useStore((s) => s.sim.agents);
  const { setEra } = useActions();
  const [ask, setAsk] = useState<Era | null>(null);
  const byPhase = useMemo(() => {
    const seeded = agents.filter((a) => a.source === 'seed' || a.status !== 'draft');
    return [1, 2, 3].map((p) => seeded.filter((a) => a.phase === p));
  }, [agents]);
  const known = byPhase.reduce((s, g) => s + g.length, 0);
  const target = ERAS.find((e) => e.phase === 3)?.agentsTarget ?? 40;
  const asking = ERAS.find((e) => e.id === ask);
  return (
    <>
      <ol className="relative grid gap-3 md:grid-cols-2 2xl:grid-cols-4">
        {ERAS.map((e, i) => (
          <PhaseCard key={e.id} e={e} i={i} current={DEMO_DATA && e.id === era} agents={e.phase < 4 ? byPhase[e.phase - 1] : []} more={e.phase === 3 ? Math.max(0, target - known) : 0} onJump={setAsk} />
        ))}
      </ol>
      <Modal
        open={Boolean(asking)}
        onClose={() => setAsk(null)}
        size="sm"
        icon={<History size={18} />}
        title={asking ? `Jump to ${asking.label}?` : ''}
        subtitle={asking?.when}
        footer={
          <>
            <Button variant="ghost" onClick={() => setAsk(null)}>
              Stay here
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (ask) setEra(ask);
                setAsk(null);
              }}
            >
              Jump
            </Button>
          </>
        }
      >
        <p className="text-[14px] text-ink-2">{asking?.summary}</p>
        <p className="mt-2 text-[13px] text-muted">The demo floor restarts at the beginning of that phase: requests, budgets, agents and approvals. Missions you earned are kept.</p>
      </Modal>
    </>
  );
}
