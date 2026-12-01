import { CheckCircle2, KeyRound, Timer, XCircle } from 'lucide-react';
import { LevelBadge } from '../../../components/badges';
import { TechReveal, WallNotice } from '../../../components/RoleHints';
import { commandById } from '../../../data/commands';
import { rupees } from '../../../domain/format';
import { FACTOR_ORDER, FACTORS, LEVELS } from '../../../domain/levels';
import { ROLES } from '../../../domain/roles';
import { fmtDayTime, fmtRelative } from '../../../domain/time';
import type { CommandRequest, Level } from '../../../domain/types';
import type { InboxItem } from '../../../store/selectors';
import { useActions, useNames, useNow } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { ActorAvatar, PersonAvatar } from '../../../ui/Avatar';
import { Badge } from '../../../ui/Badge';
import { Button } from '../../../ui/Button';
import { levelVar } from '../../../ui/colors';
import { cn } from '../../../ui/cn';
import { CardShell } from './CardShell';

/** The five impact factors as 3-step bars; the highest one sets the level. */
function FactorBars({ cr }: { cr: CommandRequest }) {
  const top = Math.max(...FACTOR_ORDER.map((k) => cr.factors[k]));
  return (
    <ul className="grid gap-1.5 sm:grid-cols-2">
      {FACTOR_ORDER.map((k) => {
        const score = cr.factors[k];
        return (
          <li key={k} className={cn('flex items-center gap-2 rounded-lg px-2 py-1 text-[12px]', score === top && score > 0 && 'bg-surface-2')}>
            <span className="w-23 shrink-0 font-semibold text-ink-2">{FACTORS[k].label}</span>
            <span className="flex gap-0.5" aria-hidden="true">
              {[1, 2, 3].map((s) => (
                <span key={s} className="h-2 w-4 rounded-sm" style={{ background: s <= score ? levelVar(score) : 'var(--surface-3)' }} />
              ))}
            </span>
            <span className="min-w-0 truncate text-muted">{FACTORS[k].scores[score]}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Key slots: one per role group that must say yes (L4 needs two or three keys). */
function Keys({ cr }: { cr: CommandRequest }) {
  const turned = cr.needs.filter((g) => cr.approvals.some((a) => g.includes(a.role))).length;
  return (
    <div>
      <div className="mb-1.5 text-[12px] font-bold text-ink-2">
        {turned} of {cr.needs.length} key{cr.needs.length > 1 ? 's' : ''} turned
      </div>
      <ul className="flex flex-wrap gap-2">
        {cr.needs.map((g) => {
          const a = cr.approvals.find((x) => g.includes(x.role));
          return (
            <li key={g.join('-')} className={cn('flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-[12.5px]', a ? 'border-[color-mix(in_srgb,var(--good)_45%,transparent)] bg-[color-mix(in_srgb,var(--good)_8%,var(--surface))]' : 'border-dashed border-line-2')}>
              {a ? <PersonAvatar id={a.personaId} size="xs" /> : <KeyRound size={14} className="text-faint" aria-hidden="true" />}
              <span className="font-semibold text-ink">{g.map((r) => ROLES[r].short).join(' or ')}</span>
              {a && <CheckCircle2 size={13} className="text-good" aria-label="turned" />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Countdown({ cr }: { cr: CommandRequest }) {
  const now = useNow();
  const next = Math.min(4, cr.level + 1) as Level;
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-muted">
      <Timer size={13} aria-hidden="true" />
      {cr.level < 4 ? `Moves up to L${next} ${fmtRelative(cr.dueBy, now)} if nobody answers` : `Respond by ${fmtDayTime(cr.dueBy)}`}
    </span>
  );
}

/** An agent asks for a risky action. Level by impact; the people who must say yes; the clock. */
export function CommandCard({ item }: { item: InboxItem }) {
  const cr = useStore((s) => s.sim.commandRequests.find((c) => c.id === item.commandId));
  const names = useNames();
  const { signCommand } = useActions();
  if (!cr) return null;
  const cmd = commandById(cr.commandId);
  const info = LEVELS[cr.level];
  return (
    <CardShell
      accent={levelVar(cr.level)}
      badges={
        <>
          <LevelBadge level={cr.level} showName />
          {cr.status === 'escalated' && <Badge tone="warn">Moved up: nobody answered in time</Badge>}
          {cr.cost !== undefined && <Badge>{rupees(cr.cost)}</Badge>}
        </>
      }
      title={cr.detail}
      detail={
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <ActorAvatar id={cr.askedBy} size="xs" /> {names[cr.askedBy] ?? cr.askedBy} asked · {cmd?.label ?? cr.commandId} · {info.shop}
        </span>
      }
      link={cr.requestId ? { to: `/requests/${cr.requestId}`, label: 'Open the case file' } : undefined}
    >
      <div className="space-y-3">
        <FactorBars cr={cr} />
        <p className="text-[12.5px] text-muted">
          Who says yes at L{cr.level}: {info.who}. At night: {info.atNight.toLowerCase()}.
        </p>
        <Keys cr={cr} />
        <Countdown cr={cr} />
        <TechReveal label="Why this level">
          <ul className="list-disc space-y-0.5 pl-5 text-[12.5px] text-ink-2">
            <li>Level = the highest single factor, not the average. Two factors at 3, or the owner list, is L4.</li>
            <li>Personal data and spend over ₹10,000 always need at least L3 (catalogue rule).</li>
            <li>Flight Control scores the batch as a whole, so an agent can’t split a big action into small ones.</li>
          </ul>
        </TechReveal>
        {item.canAct ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon={<KeyRound size={15} />} onClick={() => signCommand(cr.id, true)}>
              {cr.level === 4 ? 'Turn my key' : 'Approve'}
            </Button>
            <Button variant="secondary" icon={<XCircle size={15} />} onClick={() => signCommand(cr.id, false)}>
              Refuse
            </Button>
          </div>
        ) : (
          <WallNotice reason={item.blockedReason ?? 'Someone who is not the author must approve this.'} compact />
        )}
      </div>
    </CardShell>
  );
}
