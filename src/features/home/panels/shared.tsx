import { ArrowRight, Bot, CircleAlert, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { StatusPill } from '../../../components/badges';
import { StepTrack } from '../../../components/StepTrack';
import type { RequestItem } from '../../../domain/types';
import { useNames, usePlain } from '../../../store/hooks';
import { waitingOn } from '../../../store/selectors';
import { LinkButton } from '../../../ui/Button';
import { Card, CardHeader } from '../../../ui/Card';

export interface PanelProps {
  title: ReactNode;
  eyebrow?: ReactNode;
  icon?: ReactNode;
  subtitle?: ReactNode;
  to?: string;
  toLabel?: string;
  children: ReactNode;
  className?: string;
}

export function Panel({ title, eyebrow, icon, subtitle, to, toLabel = 'Open', children, className }: PanelProps) {
  const plain = usePlain();
  return (
    <Card className={className}>
      <CardHeader
        icon={icon}
        eyebrow={typeof eyebrow === 'string' ? plain(eyebrow) || undefined : eyebrow}
        title={title}
        subtitle={subtitle}
        actions={
          to ? (
            <LinkButton to={to} size="sm" variant="ghost" iconRight={<ArrowRight size={14} />}>
              {toLabel}
            </LinkButton>
          ) : undefined
        }
      />
      {children}
    </Card>
  );
}

/** One request in a panel: key, title, status, the whole pipeline track and what it waits for. */
export function RequestMini({ r, extra }: { r: RequestItem; extra?: ReactNode }) {
  const names = useNames();
  const plain = usePlain();
  const w = waitingOn(r, names);
  const WhoIcon = r.stepState === 'question' || r.stepState === 'hold' ? CircleAlert : w.who === 'agent' ? Bot : UserRound;
  return (
    <li>
      <Link to={`/requests/${r.id}`} className="block rounded-xl border border-line bg-surface-2 px-3 py-2.5 transition-colors hover:border-line-2 hover:bg-surface">
        <div className="flex items-center gap-2">
          <span className="shrink-0 font-mono text-[11.5px] font-bold text-muted">{r.key}</span>
          <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-ink">{r.title}</span>
          <StatusPill status={r.status} outcome={r.outcome} className="hidden shrink-0 sm:inline-flex" />
        </div>
        <StepTrack request={r} size="sm" className="mt-2" />
        <div className="mt-1.5 flex items-center gap-1.5 text-[12px] text-ink-2">
          <WhoIcon size={13} className={w.who === 'agent' ? 'text-agent' : 'text-person'} aria-hidden="true" />
          <span className="truncate">{plain(w.text)}</span>
          {extra && <span className="ml-auto shrink-0">{extra}</span>}
        </div>
      </Link>
    </li>
  );
}

export function RequestList({ items, empty, limit = 4 }: { items: RequestItem[]; empty: string; limit?: number }) {
  if (items.length === 0) return <p className="rounded-xl border border-dashed border-line-2 px-3 py-4 text-center text-[13px] text-muted">{empty}</p>;
  return (
    <ul className="space-y-2">
      {items.slice(0, limit).map((r) => (
        <RequestMini key={r.id} r={r} />
      ))}
      {items.length > limit && <li className="px-1 text-[12px] text-muted">+{items.length - limit} more</li>}
    </ul>
  );
}

export function MiniStat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface-2 px-3 py-2.5">
      <div className="text-[11.5px] font-semibold text-muted">{label}</div>
      <div className="mt-0.5 font-display text-[20px] leading-none font-extrabold text-ink">{value}</div>
      {hint && <div className="mt-1 text-[11.5px] text-muted">{hint}</div>}
    </div>
  );
}
