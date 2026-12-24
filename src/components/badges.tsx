import { Bot, Bug, CircleHelp, Lock, Shuffle, UserRound } from 'lucide-react';
import { wasStopped } from '../domain/ended';
import { LEVELS } from '../domain/levels';
import { GATE_INFO, STATUSES } from '../domain/pipeline';
import { LANES } from '../domain/roles';
import type { GateId, Lane, Level, RequestKind, StatusId } from '../domain/types';
import { useExpert } from '../store/hooks';
import { Badge } from '../ui/Badge';
import { cn } from '../ui/cn';
import { laneVar, levelVar } from '../ui/colors';
import { Tip } from '../ui/Layout';

/** L0–L4 approval level, with the shop analogy on hover. Expert view shows "L#"; Simple view says who says yes. */
export function LevelBadge({ level, showName, className }: { level: Level; showName?: boolean; className?: string }) {
  const info = LEVELS[level];
  const expert = useExpert();
  return (
    <Tip text={`${info.name}: ${info.who}`}>
      <span
        className={cn('inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border px-2 text-[12px] font-bold whitespace-nowrap text-ink', className)}
        style={{ borderColor: `color-mix(in srgb, ${levelVar(level)} 55%, transparent)`, background: `color-mix(in srgb, ${levelVar(level)} 14%, transparent)` }}
      >
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: levelVar(level) }} aria-hidden="true" />
        {expert ? `L${level}` : info.name}
        {expert && showName && <span className="font-semibold text-ink-2">· {info.name}</span>}
      </span>
    </Tip>
  );
}

export function LaneBadge({ lane, className }: { lane: Lane | 'any' | 'leadership'; className?: string }) {
  const label = lane === 'any' ? 'Shared' : lane === 'leadership' ? 'Leadership' : LANES[lane].label;
  return (
    <Badge dot={laneVar(lane)} className={className}>
      {label}
    </Badge>
  );
}

/** Simple view: what happens at each yes point, in two or three words. */
export const GATE_PLAIN: Record<GateId, string> = {
  H0: 'Pick',
  H1: 'Take it on?',
  H2: 'Approve the plan',
  H3: 'How to build',
  H4: 'Check the code',
  H5: 'Try it out',
  H6: 'Go live',
};

export function GateBadge({ gate, className }: { gate: GateId; className?: string }) {
  const expert = useExpert();
  return (
    <Tip text={`${GATE_INFO[gate].label}: ${GATE_INFO[gate].who} decides`}>
      <span className={cn('inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-[color-mix(in_srgb,var(--person)_45%,transparent)] bg-[color-mix(in_srgb,var(--person)_12%,transparent)] px-1.5 text-[12px] font-bold whitespace-nowrap text-ink', expert && 'font-mono', className)}>
        <UserRound size={12} aria-hidden="true" />
        {expert ? gate : GATE_PLAIN[gate]}
      </span>
    </Tip>
  );
}

const STATUS_DOT: Record<string, string> = {
  business: 'var(--business)',
  build: 'var(--build)',
  test: 'var(--test)',
  uat: 'var(--uat)',
  good: 'var(--good)',
  muted: 'var(--faint)',
  neutral: 'var(--faint)',
};

export function StatusPill({ status, outcome, className }: { status: StatusId; outcome?: string; className?: string }) {
  const s = STATUSES[status];
  return (
    <Badge dot={STATUS_DOT[s.tone]} className={className}>
      {wasStopped({ status, outcome }) ? 'Stopped' : s.label}
    </Badge>
  );
}

export function KindBadge({ kind }: { kind: RequestKind }) {
  if (kind === 'bug') return <Badge tone="bad" icon={<Bug size={12} />}>Bug</Badge>;
  if (kind === 'question') return <Badge icon={<CircleHelp size={12} />}>Question</Badge>;
  return <Badge icon={<Shuffle size={12} />}>Change</Badge>;
}

/** "Agent" vs "Person" marker: shape + icon + word, never colour alone. */
export function ActorKindTag({ kind }: { kind: 'agent' | 'person' | 'system' }) {
  if (kind === 'agent') return <Badge tone="accent" icon={<Bot size={12} />}>Agent</Badge>;
  if (kind === 'person') return <Badge tone="person" icon={<UserRound size={12} />}>Person</Badge>;
  return <Badge icon={<Lock size={12} />}>Rules</Badge>;
}
