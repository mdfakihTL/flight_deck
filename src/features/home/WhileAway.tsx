import { Bot, Coins, FastForward, Inbox, MessagesSquare, Moon, Sunrise } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { DEMO_DATA } from '../../config/demoData';
import { stepById } from '../../domain/pipeline';
import { rupees } from '../../domain/format';
import { fmtDayTime, fmtDuration } from '../../domain/time';
import { useActions } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ProgressBar } from '../../ui/Meters';
import { lastNight } from './night';

function Tile({ icon, value, label }: { icon: ReactNode; value: string; label: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2.5">
      <div className="flex items-center gap-1.5 text-white/70">{icon}</div>
      <div className="mt-1 font-display text-[clamp(16px,1.35vw,22px)] leading-none font-extrabold whitespace-nowrap text-white tabular-nums">{value}</div>
      <div className="mt-1 text-[11.5px] text-white/70">{label}</div>
    </div>
  );
}

interface CardProps {
  live: boolean;
  from?: number;
  to?: number;
  tiles: { icon: ReactNode; value: string; label: string }[];
  /** Decisions in the morning list. */
  waiting?: number;
  children: ReactNode;
}

function NightCard({ live, from, to, tiles, waiting, children }: CardProps) {
  return (
    <Card padded={false} className="overflow-hidden">
      <div className="relative bg-[linear-gradient(160deg,#0b1430,#1b2a57_60%,#3b2d5a)] p-5 text-white">
        <Moon size={74} className="absolute -top-4 -right-3 text-white/10" aria-hidden="true" />
        <div className="text-[11.5px] font-bold tracking-[0.12em] text-white/70 uppercase">{live ? 'Right now, while people are away' : 'While you were away'}</div>
        <div className="mt-1 font-display text-[21px] leading-tight font-extrabold">
          {from && to ? `${fmtDuration(to - from)} with no people online.` : 'No night run yet.'}
        </div>
        {from && to && (
          <div className="mt-0.5 text-[12px] text-white/70">
            {fmtDayTime(from)} → {live ? 'now' : fmtDayTime(to)}
          </div>
        )}
        <div className="mt-3 grid grid-cols-3 gap-2">
          {tiles.map((t) => <Tile key={t.label} {...t} />)}
        </div>
        {waiting !== undefined && (
          <div className="mt-3 flex items-center gap-1.5 text-[12.5px] text-white/80">
            <Inbox size={14} aria-hidden="true" /> {waiting} decisions were waiting in the morning list.
          </div>
        )}
      </div>
      <div className="p-4">{children}</div>
    </Card>
  );
}

const count = (n: number): string => n.toLocaleString('en-IN');

/** The real floor: counted from the case files. Nights are not skipped, they happen. */
function RealNight() {
  const requests = useStore((s) => s.sim.requests);
  const now = useStore((s) => s.sim.now);
  const night = useMemo(() => lastNight(requests, now), [requests, now]);
  const waiting = requests.filter((r) => r.stepState === 'question' || (r.stepState === 'waiting' && stepById(r.stepId).kind === 'gate')).length;
  return (
    <NightCard
      live={night.live}
      from={night.from}
      to={night.to}
      tiles={[
        { icon: <Bot size={14} />, value: count(night.steps), label: 'agent steps done' },
        { icon: <MessagesSquare size={14} />, value: count(night.messages), label: 'hand-offs, messages' },
        { icon: <Inbox size={14} />, value: count(waiting), label: 'decisions waiting now' },
      ]}
    >
      <p className="text-[13px] text-muted">Agents keep working at night on what needs no judgement; every decision waits for a person.</p>
    </NightCard>
  );
}

/** "While you were away": what agents did since people logged off, and on the demo floor the Skip-the-night button. */
export function WhileAway() {
  return DEMO_DATA ? <DemoNight /> : <RealNight />;
}

function DemoNight() {
  const report = useStore((s) => s.sim.nightReport);
  const counter = useStore((s) => s.sim.nightCounter);
  const now = useStore((s) => s.sim.now);
  const ff = useStore((s) => s.clock.fastForwardTo);
  const { skipNight } = useActions();
  const live = counter.since > 0;
  const from = live ? counter.since : report?.from;
  const to = live ? now : report?.to;
  const steps = live ? counter.agentSteps : report?.agentSteps ?? 0;
  const messages = live ? counter.messages : report?.messages ?? 0;
  const cost = live ? counter.cost : report?.cost ?? 0;
  return (
    <NightCard
      live={live}
      from={from}
      to={to}
      tiles={[
        { icon: <Bot size={14} />, value: count(steps), label: 'agent steps done' },
        { icon: <MessagesSquare size={14} />, value: count(messages), label: 'hand-offs, readbacks' },
        { icon: <Coins size={14} />, value: rupees(cost), label: 'AI spend' },
      ]}
      {...(!live && report ? { waiting: report.gatesWaiting } : {})}
    >
      {ff ? (
        <div>
          <div className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-ink">
            <Sunrise size={15} className="text-warn-ink" aria-hidden="true" /> The night is passing… agents are working.
          </div>
          <ProgressBar value={1} striped color="var(--accent)" label="Fast-forwarding the night" />
        </div>
      ) : (
        <>
          <p className="text-[13px] text-muted">Skip the night fast-forwards to 9 AM tomorrow. Agents keep working on what needs no judgement; every decision waits for a person.</p>
          <Button className="mt-3 w-full" variant="primary" icon={<FastForward size={16} />} onClick={skipNight}>
            Skip the night
          </Button>
        </>
      )}
    </NightCard>
  );
}
