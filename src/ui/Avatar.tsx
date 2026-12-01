import { Bot, ShieldCheck, TowerControl } from 'lucide-react';
import { personaById } from '../data/people';
import { initials } from '../domain/format';
import type { Agent, AgentStatus, Subagent } from '../domain/types';
import { useStore } from '../store/useStore';
import { cn } from './cn';
import { laneVar } from './colors';
import { Icon } from './Icon';

const SIZES = { xs: 20, sm: 28, md: 36, lg: 48, xl: 72 } as const;
type Size = keyof typeof SIZES;

export function PersonAvatar({ id, size = 'md', ring, className }: { id: string; size?: Size; ring?: boolean; className?: string }) {
  const p = personaById(id);
  const px = SIZES[size];
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white', ring && 'ring-2 ring-surface', className)}
      style={{ width: px, height: px, fontSize: Math.max(9, px * 0.38), background: p?.color ?? 'var(--person)' }}
      title={p ? `${p.name} · ${p.title}` : id}
      aria-label={p?.name ?? id}
    >
      {initials(p?.name ?? id)}
    </span>
  );
}

function agentColor(agent: Pick<Agent, 'lane' | 'color' | 'source'>): string {
  return agent.source === 'seed' ? laneVar(agent.lane) : agent.color;
}

const STATUS_DOT: Partial<Record<AgentStatus, string>> = {
  live: 'var(--good)',
  paused: 'var(--warn)',
  resting: 'var(--serious)',
  shadow: 'var(--l2)',
  trial: 'var(--l2)',
  draft: 'var(--faint)',
};

/** Agents are rounded squares (people are circles), tinted by lane, glowing in Night. */
export function AgentAvatar({ agent, size = 'md', status, working, className }: { agent: Pick<Agent, 'icon' | 'lane' | 'color' | 'source' | 'name'>; size?: Size; status?: AgentStatus; working?: boolean; className?: string }) {
  const px = SIZES[size];
  const color = agentColor(agent);
  return (
    <span className={cn('relative inline-flex shrink-0', className)} style={{ width: px, height: px }} title={`${agent.name} agent`}>
      {working && <span className="absolute -inset-1 animate-pulse-soft rounded-[30%] opacity-60" style={{ boxShadow: `0 0 18px 2px ${color}` }} aria-hidden="true" />}
      <span
        className="relative inline-flex h-full w-full items-center justify-center rounded-[30%] text-white"
        style={{ background: `linear-gradient(145deg, color-mix(in srgb, ${color} 92%, white), ${color})`, boxShadow: `inset 0 -2px 0 rgb(0 0 0 / 0.15)` }}
      >
        <Icon name={agent.icon} size={Math.round(px * 0.52)} strokeWidth={2.2} />
      </span>
      {status && STATUS_DOT[status] && (
        <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-surface" style={{ background: STATUS_DOT[status] }} aria-label={status} />
      )}
    </span>
  );
}

export function SubagentGlyph({ sub, size = 'sm' }: { sub: Pick<Subagent, 'icon' | 'lane' | 'name' | 'kind'>; size?: Size }) {
  const px = SIZES[size];
  const color = laneVar(sub.lane);
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full border-2"
      style={{ width: px, height: px, borderColor: color, background: `color-mix(in srgb, ${color} 14%, var(--surface))`, color: 'var(--ink)' }}
      title={`${sub.name} (${sub.kind === 'rules' ? 'plain rules' : sub.kind === 'tool' ? 'tool' : 'AI'})`}
    >
      <Icon name={sub.icon} size={Math.round(px * 0.55)} />
    </span>
  );
}

/** Any actor id: Flight Control, an agent, a subagent or a person. */
export function ActorAvatar({ id, size = 'sm' }: { id: string; size?: Size }) {
  const agent = useStore((s) => s.sim.agents.find((a) => a.id === id));
  const sub = useStore((s) => s.sim.subagents.find((x) => x.id === id));
  const px = SIZES[size];
  if (id === 'fc') {
    return (
      <span className="inline-flex shrink-0 items-center justify-center rounded-[30%] bg-fc text-(--accent-ink)" style={{ width: px, height: px }} title="Flight Control (rules, not AI)">
        <TowerControl size={Math.round(px * 0.55)} />
      </span>
    );
  }
  if (agent) return <AgentAvatar agent={agent} size={size} />;
  if (sub) return <SubagentGlyph sub={sub} size={size} />;
  if (personaById(id)) return <PersonAvatar id={id} size={size} />;
  if (id === 'pii-shield') {
    return (
      <span className="inline-flex shrink-0 items-center justify-center rounded-full bg-good text-white" style={{ width: px, height: px }}>
        <ShieldCheck size={Math.round(px * 0.55)} />
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full bg-surface-3 text-muted" style={{ width: px, height: px }}>
      <Bot size={Math.round(px * 0.55)} />
    </span>
  );
}
