import { motion } from 'framer-motion';
import { BedDouble, CirclePause, CirclePlay, OctagonPause, Play, Power } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Agent } from '../../domain/types';
import { NeedRole } from '../../components/RoleHints';
import { useActions, useCan } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { AgentAvatar } from '../../ui/Avatar';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { cn } from '../../ui/cn';
import { Modal } from '../../ui/Modal';
import { boardAgents, jobsByAgent } from './controlsData';

function StatusWord({ agent }: { agent: Agent }) {
  if (agent.status === 'paused') return <Badge tone="warn" icon={<CirclePause size={12} />}>Paused</Badge>;
  if (agent.status === 'resting') return <Badge icon={<BedDouble size={12} />}>Resting till midnight</Badge>;
  return <Badge tone="good" icon={<CirclePlay size={12} />}>Live</Badge>;
}

function AgentTile({ agent, jobs, canPause }: { agent: Agent; jobs: { id: string; key: string }[]; canPause: boolean }) {
  const { setAgentStatus } = useActions();
  const paused = agent.status === 'paused';
  return (
    <div className={cn('flex flex-col gap-3 rounded-2xl border bg-surface p-3.5 shadow-card', paused ? 'border-[color-mix(in_srgb,var(--warn)_55%,transparent)]' : 'border-line')}>
      <div className="flex items-center gap-3">
        <AgentAvatar agent={agent} size="md" status={agent.status} working={jobs.length > 0 && agent.status === 'live'} />
        <div className="min-w-0 flex-1">
          <Link to={`/crew/agents/${agent.id}`} className="block truncate text-[14px] font-bold text-ink hover:underline">
            {agent.name}
          </Link>
          <StatusWord agent={agent} />
        </div>
      </div>
      <div className="min-h-9 text-[12.5px] text-ink-2">
        {jobs.length === 0 ? (
          <span className="text-muted">No job running right now.</span>
        ) : (
          <>
            {paused ? 'Waiting where they are: ' : 'Working on: '}
            {jobs.slice(0, 3).map((j, i) => (
              <span key={j.id}>
                {i > 0 && ', '}
                <Link to={`/requests/${j.id}`} className="font-mono font-semibold text-ink hover:underline">
                  {j.key}
                </Link>
              </span>
            ))}
            {jobs.length > 3 && ` +${jobs.length - 3}`}
          </>
        )}
      </div>
      {agent.status !== 'resting' && (
        <Button
          size="sm"
          variant={paused ? 'good' : 'secondary'}
          disabled={!canPause}
          icon={paused ? <Play size={14} /> : <CirclePause size={14} />}
          onClick={() => setAgentStatus(agent.id, paused ? 'live' : 'paused')}
          title={canPause ? undefined : 'The pipeline owner, Head of Tech or Security can pause agents'}
        >
          {paused ? 'Resume' : 'Pause'}
        </Button>
      )}
    </div>
  );
}

/** The big red switch: pause every agent at once. Gates and people keep working; nothing is lost. */
function KillSwitch({ agents, canPause }: { agents: Agent[]; canPause: boolean }) {
  const { setAgentStatus } = useActions();
  const [ask, setAsk] = useState(false);
  const live = agents.filter((a) => a.status === 'live');
  const paused = agents.filter((a) => a.status === 'paused');
  const allPaused = live.length === 0 && paused.length > 0;
  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-[linear-gradient(135deg,color-mix(in_srgb,var(--bad)_10%,var(--surface)),var(--surface))] p-5">
      <div className="flex flex-wrap items-center gap-4">
        <motion.span
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-pop"
          style={{ background: allPaused ? 'var(--warn)' : 'var(--bad)' }}
          animate={allPaused ? { scale: [1, 1.05, 1] } : undefined}
          transition={{ repeat: Infinity, duration: 2 }}
        >
          <Power size={26} aria-hidden="true" />
        </motion.span>
        <div className="min-w-0 flex-1">
          <div className="font-display text-[19px] font-extrabold text-ink">{allPaused ? 'Every agent is paused' : 'Pause every agent'}</div>
          <p className="text-[13px] text-muted">
            {allPaused
              ? 'Jobs are waiting exactly where they stopped. People and gates carry on. Resume to pick up from the same step.'
              : `One switch stops all ${live.length} live agents. Jobs wait where they are, nothing is lost, and every gate still works for people.`}
          </p>
        </div>
        {canPause ? (
          allPaused ? (
            <Button variant="good" icon={<Play size={16} />} onClick={() => paused.forEach((a) => setAgentStatus(a.id, 'live'))}>
              Resume all
            </Button>
          ) : (
            <Button variant="danger" icon={<OctagonPause size={16} />} onClick={() => setAsk(true)} disabled={live.length === 0}>
              Pause all agents
            </Button>
          )
        ) : null}
      </div>
      {!canPause && <NeedRole className="mt-3" permission="agents.pause" why="The pipeline owner, the Head of Technology or Security can pause agents." />}
      <Modal
        open={ask}
        onClose={() => setAsk(false)}
        size="sm"
        icon={<OctagonPause size={20} className="text-bad" />}
        title={`Pause all ${live.length} agents?`}
        subtitle="Use this for an incident, a bad model release or a budget emergency."
        footer={
          <>
            <Button variant="ghost" onClick={() => setAsk(false)}>
              Keep them running
            </Button>
            <Button
              variant="danger"
              icon={<OctagonPause size={15} />}
              onClick={() => {
                live.forEach((a) => setAgentStatus(a.id, 'paused'));
                setAsk(false);
              }}
            >
              Pause all now
            </Button>
          </>
        }
      >
        <ul className="space-y-2 text-[13.5px] text-ink-2">
          <li>• Every job waits at the step it reached. Nothing is deleted or redone.</li>
          <li>• People keep deciding at every gate; approvals still work.</li>
          <li>• Everyone involved is told on Google Chat, and the black box records who pressed it.</li>
          <li>• Resume brings each agent back to the same step, after a fresh readback.</li>
        </ul>
      </Modal>
    </div>
  );
}

export function AgentPauseBoard() {
  const agents = useStore((s) => s.sim.agents);
  const requests = useStore((s) => s.sim.requests);
  const canPause = useCan('agents.pause');
  const board = useMemo(() => boardAgents(agents), [agents]);
  const jobs = useMemo(() => jobsByAgent(requests), [requests]);
  return (
    <div className="space-y-4">
      <KillSwitch agents={board} canPause={canPause} />
      <Card padded={false}>
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {board.map((a) => (
            <AgentTile key={a.id} agent={a} canPause={canPause} jobs={(jobs.get(a.id) ?? []).map((r) => ({ id: r.id, key: r.key }))} />
          ))}
        </div>
      </Card>
    </div>
  );
}
