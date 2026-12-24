import { Bot, ClipboardList, Coins, Hourglass, Inbox, MessageCircleQuestion, Moon, Repeat2, ShieldCheck, TrendingUp, UserRound, type LucideIcon } from 'lucide-react';
import { useMemo } from 'react';
import { DEMO_DATA } from '../../config/demoData';
import { rupeesShort } from '../../domain/format';
import type { Role } from '../../domain/types';
import { usePersona } from '../../store/hooks';
import { isOpenRequest, type Kpis } from '../../store/selectors';
import { useStore } from '../../store/useStore';
import { Stat } from '../../ui/Layout';
import { useInbox, useKpis } from './homeHooks';

type TileId = 'open' | 'age' | 'gates' | 'agents' | 'questions' | 'spend' | 'value' | 'night' | 'lead' | 'rework' | 'mine' | 'inbox' | 'safeguards';

interface TileDef {
  label: string;
  icon: LucideIcon;
  tone: string;
  value: (k: Kpis, extra: Extra) => number;
  format?: (n: number) => string;
  compare?: (k: Kpis) => string;
}

interface Extra {
  mine: number;
  inbox: number;
  safeguards: number;
}

const oneDp = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
/** Averages are 0 only when there is nothing to average, so say so instead of "0.0 days". */
const daysOrDash = (n: number) => (n > 0 ? `${oneDp(n)} days` : '–');
const whole = (n: number) => Math.round(n).toLocaleString('en-IN');

const TILES: Record<TileId, TileDef> = {
  open: { label: 'Open requests', icon: ClipboardList, tone: 'var(--business)', value: (k) => k.open },
  age: { label: 'Average age of an open request', icon: Hourglass, tone: 'var(--accent)', value: (k) => k.avgAgeDays, format: daysOrDash, compare: () => 'was 23 days · target ≤10*' },
  gates: { label: 'Waiting for people', icon: UserRound, tone: 'var(--person)', value: (k) => k.atGates, compare: () => 'every decision is a person’s' },
  agents: { label: 'Agent steps running now', icon: Bot, tone: 'var(--agent)', value: (k) => k.agentsWorking, compare: (k) => (k.night ? 'night shift: agents only' : 'alongside people') },
  questions: { label: 'Agents asking instead of guessing', icon: MessageCircleQuestion, tone: 'var(--warn)', value: (k) => k.questions },
  spend: { label: 'AI spend this month', icon: Coins, tone: 'var(--good)', value: (k) => k.spentMTD, format: (n) => rupeesShort(n), compare: (k) => (k.budgetMTD > 0 ? `of ${rupeesShort(k.budgetMTD)} budgeted` : 'no budget set yet') },
  value: { label: 'Value released (14 days)*', icon: TrendingUp, tone: 'var(--good)', value: (k) => k.valueMTD, format: (n) => rupeesShort(n), compare: () => '8 people-hours × ₹450 per request' },
  night: { label: 'Work done after hours', icon: Moon, tone: 'var(--platform)', value: (k) => k.nightShare * 100, format: (n) => `${Math.round(n)}%`, compare: () => 'was 0%: work slept at night' },
  lead: { label: 'Days from ask to release', icon: Hourglass, tone: 'var(--accent)', value: (k) => k.avgLeadDays, format: daysOrDash, compare: () => 'releases in the last 14 days' },
  rework: { label: 'Rework loops per request', icon: Repeat2, tone: 'var(--build)', value: (k) => k.reworkPerRequest, format: oneDp, compare: () => 'was 2 · target ≤1' },
  mine: { label: 'My open requests', icon: ClipboardList, tone: 'var(--business)', value: (_k, e) => e.mine },
  inbox: { label: 'Waiting for you', icon: Inbox, tone: 'var(--person)', value: (_k, e) => e.inbox, compare: () => 'gates, keys and questions' },
  safeguards: { label: 'Safeguards that fired', icon: ShieldCheck, tone: 'var(--good)', value: (_k, e) => e.safeguards, compare: () => 'logged as evidence (E1–E9)' },
};

const BY_ROLE: Record<Role, TileId[]> = {
  requester: ['mine', 'inbox', 'age', 'agents'],
  product_owner: ['inbox', 'gates', 'age', 'questions'],
  developer: ['inbox', 'agents', 'questions', 'rework'],
  tech_lead: ['inbox', 'rework', 'gates', 'agents'],
  qa: ['inbox', 'rework', 'night', 'agents'],
  manager: ['inbox', 'lead', 'rework', 'spend'],
  head_of_tech: ['open', 'age', 'spend', 'value'],
  finance: ['spend', 'value', 'open', 'night'],
  admin: ['agents', 'questions', 'spend', 'night'],
  security: ['safeguards', 'inbox', 'agents', 'open'],
  cloud: ['inbox', 'agents', 'spend', 'open'],
};

export function RoleKpis() {
  const persona = usePersona();
  const k = useKpis();
  const inbox = useInbox();
  const requests = useStore((s) => s.sim.requests);
  const audit = useStore((s) => s.sim.audit);
  const extra = useMemo<Extra>(
    () => ({
      mine: requests.filter((r) => r.requesterId === persona.id && isOpenRequest(r)).length,
      inbox: inbox.filter((i) => i.canAct).length,
      safeguards: audit.filter((a) => a.control).length,
    }),
    [requests, inbox, audit, persona.id],
  );
  return (
    <section aria-label="Key numbers for your role" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {BY_ROLE[persona.role].map((id) => {
        const t = TILES[id];
        const I = t.icon;
        return (
          <Stat
            key={id}
            label={t.label}
            icon={<I size={14} aria-hidden="true" />}
            value={t.value(k, extra)}
            format={t.format ?? whole}
            compare={t.compare?.(k)}
            tone={t.tone}
          />
        );
      })}
      <p className="col-span-2 text-[11.5px] text-faint lg:col-span-4">{DEMO_DATA ? 'Live from the demo floor. ' : ''}* Estimates until the Auditor validates the baseline.</p>
    </section>
  );
}
