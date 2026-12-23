import { Bot, ExternalLink, TowerControl, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Pill } from '../../domain/delivery';
import { fmtDayTime, fmtRelative } from '../../domain/time';
import type { ActivityLine } from '../../integrations/deliveryApi';
import { Badge } from '../../ui/Badge';
import { cn } from '../../ui/cn';

/** Small shared pieces of the live request screens. */

/** Real time, not the demo clock: what happened here really happened. */
export function Stamp({ at, className }: { at: number; className?: string }) {
  return (
    <time className={cn('whitespace-nowrap', className)} title={fmtDayTime(at)} dateTime={new Date(at).toISOString()}>
      {fmtRelative(at, Date.now())}
    </time>
  );
}

export function PillBadge({ pill, testId }: { pill: Pill; testId?: string }) {
  return <Badge tone={pill.tone} {...(testId ? { 'data-testid': testId } : {})}>{pill.word}</Badge>;
}

/** Opens the item in Jira, in its own tab. */
export function JiraLinkOut({ jira, className }: { jira: { key: string; url: string }; className?: string }) {
  return (
    <a
      href={jira.url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn('inline-flex items-center gap-1 font-mono text-[12px] font-semibold text-accent hover:underline', className)}
      title={`Open ${jira.key} in Jira`}
      data-testid="jira-link"
    >
      {jira.key}
      <ExternalLink size={11} aria-hidden="true" />
    </a>
  );
}

const WHO: Readonly<Record<ActivityLine['by'], { icon: typeof Bot; color: string; label: string }>> = {
  person: { icon: UserRound, color: 'var(--person)', label: 'A person' },
  agent: { icon: Bot, color: 'var(--agent)', label: 'An agent' },
  flight_control: { icon: TowerControl, color: 'var(--fc)', label: 'Flight Control' },
};

export function WhoIcon({ by }: { by: ActivityLine['by'] }) {
  const { icon: I, color, label } = WHO[by];
  return (
    <span
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
      style={{ background: `color-mix(in srgb, ${color} 15%, var(--surface))`, color }}
      title={label}
    >
      <I size={14} aria-label={label} />
    </span>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return <p className="text-[13px] font-semibold text-bad-ink" role="alert">{children}</p>;
}
