import { ArrowRight, BrickWall, Hand, MousePointerClick, Play, ShieldAlert, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DEMO_DATA } from '../../config/demoData';
import { LaneBadge } from '../../components/badges';
import { stepById } from '../../domain/pipeline';
import type { Agent } from '../../domain/types';
import { activeJobs } from '../../store/selectors';
import { useStore } from '../../store/useStore';
import { AgentAvatar, SubagentGlyph } from '../../ui/Avatar';
import { LinkButton } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { phaseInfo } from './crewHelpers';

function FieldList({ label, items, tone }: { label: string; items: string[]; tone?: 'never' }) {
  if (!items.length) return null;
  return (
    <div className={tone === 'never' ? 'rounded-xl border border-[color-mix(in_srgb,var(--bad)_30%,transparent)] bg-[color-mix(in_srgb,var(--bad)_5%,var(--surface))] p-2.5' : ''}>
      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-faint">
        {tone === 'never' && <ShieldAlert size={12} className="text-bad-ink" />}
        {label}
      </div>
      <ul className="space-y-0.5 text-[13px] text-ink-2">
        {items.slice(0, 3).map((t) => (
          <li key={t} className="flex gap-1.5">
            <span className="mt-1.75 h-1 w-1 shrink-0 rounded-full bg-faint" aria-hidden="true" />
            {t}
          </li>
        ))}
        {items.length > 3 && <li className="text-[12px] text-muted">+{items.length - 3} more on its card</li>}
      </ul>
    </div>
  );
}

function CurrentJobs({ agentId }: { agentId: string }) {
  const jobs = useStore((s) => activeJobs(s.sim, agentId).map((r) => ({ id: r.id, key: r.key, title: r.title, step: r.stepId })));
  if (!jobs.length) return <p className="text-[13px] text-muted">No jobs right now. It picks up the next hand-off from Flight Control.</p>;
  return (
    <ul className="space-y-1.5">
      {jobs.slice(0, 4).map((j) => (
        <li key={j.id}>
          <Link to={`/requests/${j.id}`} className="flex items-center gap-2 rounded-lg border border-line px-2.5 py-1.5 text-[13px] hover:border-line-2 hover:bg-surface-2">
            <span className="font-mono text-[12px] font-bold text-ink">{j.key}</span>
            <span className="min-w-0 flex-1 truncate text-ink-2">{j.title}</span>
            <span className="shrink-0 text-[11.5px] text-muted">{stepById(j.step).label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The selected agent, shown on top of the map at the right. */
export function AgentPanel({ agent, onClose }: { agent: Agent; onClose: () => void }) {
  const subagents = useStore((s) => s.sim.subagents);
  const mine = subagents.filter((s) => agent.subagentIds.includes(s.id));
  const planned = agent.status === 'planned';
  return (
    <Card className="flex min-h-full flex-col gap-4">
      <div className="flex items-start gap-3">
        <AgentAvatar agent={agent} size="lg" status={planned ? undefined : agent.status} />
        <div className="min-w-0 flex-1">
          <div className="font-display text-xl font-extrabold leading-tight text-ink">{agent.name}</div>
          {agent.pitchName && <div className="text-[12px] text-faint">pitch: {agent.pitchName}</div>}
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <LaneBadge lane={agent.lane} />
            {planned && <span className="text-[12px] font-semibold text-muted">Joins in {phaseInfo(agent.phase).label} · {phaseInfo(agent.phase).when}</span>}
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-muted hover:bg-surface-3 hover:text-ink">
          <X size={16} />
        </button>
      </div>
      <p className="text-[14px] text-ink">{agent.mission}</p>
      <div className="grid gap-3">
        <FieldList label="Starts when" items={agent.starts} />
        <FieldList label="Reads" items={agent.reads} />
        <FieldList label="Writes" items={agent.writes} />
        <FieldList label="Hands to" items={agent.handsTo} />
        <FieldList label="Never" items={agent.never} tone="never" />
      </div>
      <div>
        <div className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-faint">Its subagents ({mine.length})</div>
        <div className="flex flex-wrap gap-1.5">
          {mine.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 py-0.5 pr-2.5 pl-0.5 text-[12px] font-semibold text-ink-2">
              <SubagentGlyph sub={s} size="xs" />
              {s.name}
            </span>
          ))}
        </div>
      </div>
      {!planned && (
        <div>
          <div className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-faint">Working on now</div>
          <CurrentJobs agentId={agent.id} />
        </div>
      )}
      <LinkButton to={`/crew/agents/${agent.id}`} variant="primary" className="mt-auto" iconRight={<ArrowRight size={15} />}>
        Open its card
      </LinkButton>
    </Card>
  );
}

/** Shown before anything is picked: how to read the map, in plain words. */
export function MapGuide() {
  const rows = [
    { icon: MousePointerClick, text: 'Click an agent to see what it does, what it reads and what it must never do.' },
    ...(DEMO_DATA ? [{ icon: Play, text: 'Press “Play a request” to watch one request cross every agent and every human gate.' }] : []),
    { icon: Hand, text: 'Agents never message each other. Every hand-off goes through Flight Control, in the middle, and is read back first.' },
    { icon: BrickWall, text: 'Red dashed lines are walls. Builders never see the hidden tests; testers never see the builders’ prompts.' },
  ];
  return (
    <Card>
      <div className="mb-3 font-display text-lg font-bold text-ink">How to read the map</div>
      <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-4">
        {rows.map((r) => (
          <li key={r.text} className="flex gap-3 text-[13.5px] text-ink-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <r.icon size={16} />
            </span>
            {r.text}
          </li>
        ))}
      </ul>
      <p className="mt-4 rounded-xl bg-surface-2 p-3 text-[12.5px] text-muted">The middle ring is shared memory: the case file of each request, the project graph and approved lessons. It is the only thing the lanes share.</p>
    </Card>
  );
}
