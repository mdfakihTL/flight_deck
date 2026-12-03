import { ArrowRight, BrickWall, Fuel, GraduationCap, Inbox, KeyRound, ListChecks, MessageCircleQuestion, Table2, TerminalSquare, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { LevelBadge, GateBadge } from '../../components/badges';
import type { Level } from '../../domain/types';
import { usePlain } from '../../store/hooks';
import type { InboxItem, InboxKind } from '../../store/selectors';
import { Button, LinkButton } from '../../ui/Button';
import { Card, CardHeader } from '../../ui/Card';
import { EmptyState, TimeAgo } from '../../ui/Layout';
import { cn } from '../../ui/cn';
import { useInbox } from './homeHooks';

export const KIND_ICON: Record<InboxKind, typeof Inbox> = {
  gate: UserRound,
  question: MessageCircleQuestion,
  pick: ListChecks,
  confirm: TerminalSquare,
  command: KeyRound,
  topup: Fuel,
  lesson: GraduationCap,
  card: Table2,
};

export const KIND_WORD: Record<InboxKind, string> = {
  gate: 'Your signature',
  question: 'An agent asks you',
  pick: 'Pick what to take up',
  confirm: 'Confirm the agent’s plan',
  command: 'Your key',
  topup: 'Budget top-up',
  lesson: 'Teach the agents',
  card: 'Table card',
};

export function targetOf(item: InboxItem): string {
  if (item.requestId && item.kind !== 'command') return `/requests/${item.requestId}`;
  if (item.kind === 'topup') return '/budgets';
  if (item.kind === 'lesson' || item.kind === 'card') return '/memory';
  return '/approvals';
}

function Row({ item }: { item: InboxItem }) {
  const navigate = useNavigate();
  const I = KIND_ICON[item.kind];
  const plain = usePlain();
  return (
    <li className={cn('flex items-start gap-3 rounded-2xl border p-3', item.canAct ? 'border-line bg-surface-2' : 'border-dashed border-[color-mix(in_srgb,var(--wall)_45%,transparent)] bg-[color-mix(in_srgb,var(--wall)_5%,var(--surface))]')}>
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface text-ink-2 shadow-card">
        {item.canAct ? <I size={17} aria-hidden="true" /> : <BrickWall size={17} className="text-wall" aria-hidden="true" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-bold tracking-[0.06em] text-muted uppercase">
          {KIND_WORD[item.kind]}
          {item.gate && <GateBadge gate={item.gate} />}
          {item.level !== undefined && item.level >= 2 && <LevelBadge level={item.level as Level} />}
        </div>
        <div className="mt-0.5 text-[14px] leading-snug font-semibold text-ink">{plain(item.title)}</div>
        <div className="mt-0.5 text-[12.5px] text-muted">
          {item.detail}
          {item.dueAt && (
            <>
              {' · due '}
              <TimeAgo at={item.dueAt} />
            </>
          )}
        </div>
        {!item.canAct && item.blockedReason && <div className="mt-1 text-[12.5px] font-semibold text-bad-ink">{item.blockedReason}</div>}
      </div>
      <Button size="sm" variant={item.canAct ? 'primary' : 'secondary'} iconRight={<ArrowRight size={14} />} onClick={() => navigate(targetOf(item))}>
        {item.canAct ? 'Open' : 'See why'}
      </Button>
    </li>
  );
}

export function WaitingForYou() {
  const inbox = useInbox();
  const top = inbox.slice(0, 3);
  const more = inbox.length - top.length;
  return (
    <Card>
      <CardHeader
        icon={<Inbox size={18} />}
        eyebrow="Morning list"
        title="Waiting for you"
        subtitle="Sorted the way the morning list is: what you can act on first, then by due date."
        actions={
          inbox.length > 0 ? (
            <LinkButton to="/approvals" size="sm" variant="ghost" iconRight={<ArrowRight size={14} />}>
              All {inbox.length}
            </LinkButton>
          ) : undefined
        }
      />
      {top.length === 0 ? (
        <EmptyState icon={<Inbox size={20} />} title="Nothing waits for you right now" body="Agents keep the work moving. Anything that needs your yes lands here, sorted by due date." />
      ) : (
        <ul className="space-y-2.5">
          {top.map((i) => (
            <Row key={i.id} item={i} />
          ))}
        </ul>
      )}
      {more > 0 && <div className="mt-2.5 text-[12.5px] text-muted">+{more} more in your approvals.</div>}
    </Card>
  );
}
